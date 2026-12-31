import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from fastapi.testclient import TestClient


def make_client():
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["DATABASE_URL"] = f"sqlite:///{path}"
    from app.database import Base, engine
    import app.models
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    from app.main import app
    return TestClient(app), path


def test_liveness_and_readiness():
    client, path = make_client()
    assert client.get("/health/live").json() == {"status": "ok"}
    assert client.get("/health/ready").status_code == 200


def test_leading_zero_gtin_and_persistence():
    client, path = make_client()
    response = client.post("/v1/products", json={
        "gtin": "012345678905",
        "market": "PT",
        "name": "Fixture",
        "brand": "Brand",
        "ingredients_original": "water, sugar",
    })
    assert response.status_code == 200
    resolved = client.get("/v1/products/resolve", params={"gtin": "012345678905"})
    assert resolved.status_code == 200
    assert resolved.json()["gtin"] == "012345678905"


def test_invalid_gtin_and_duplicate_submission():
    client, path = make_client()
    invalid = client.get("/v1/products/resolve", params={"gtin": "abc"})
    assert invalid.status_code == 422
    payload = {
        "gtin": "5601312180692",
        "name": "Carne de Porco",
        "ingredients_original": "porco",
    }
    first = client.post("/v1/submissions", json=payload)
    second = client.post("/v1/submissions", json=payload)
    assert first.json()["duplicate"] is False
    assert second.json()["duplicate"] is True


def test_exact_pork_gtin_is_haram():
    client, path = make_client()
    response = client.get(
        "/v1/products/resolve",
        params={"gtin": "5601312180692"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "haram"


def test_name_search_route():
    client, path = make_client()
    response = client.get("/v1/products/search", params={"q": "porco"})
    assert response.status_code in (200, 503)


def test_admin_moderation_requires_auth_and_supports_approval():
    os.environ["APP_ADMIN_TOKEN"] = "test-admin-token"
    client, path = make_client()
    submit = client.post("/v1/submissions", json={
        "gtin": "5601312180692",
        "name": "Carne de Porco",
        "ingredients_original": "porco",
    })
    submission_id = submit.json()["id"]

    unauthorized = client.patch(
        f"/v1/admin/submissions/{submission_id}",
        json={"action": "approve", "revision": 1, "reviewer": "reviewer"},
    )
    assert unauthorized.status_code == 401

    approved = client.patch(
        f"/v1/admin/submissions/{submission_id}",
        headers={"Authorization": "Bearer test-admin-token"},
        json={"action": "approve", "revision": 1, "reviewer": "reviewer", "reason": "Evidence checked"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    replay = client.patch(
        f"/v1/admin/submissions/{submission_id}",
        headers={"Authorization": "Bearer test-admin-token"},
        json={"action": "reject", "revision": 1, "reviewer": "reviewer"},
    )
    assert replay.status_code == 409


def test_duplicate_submission_increments_demand():
    client, path = make_client()
    payload = {
        "gtin": "5601312180692",
        "market": "PT",
        "name": "Carne de Porco",
        "ingredients_original": "porco",
    }
    first = client.post("/v1/submissions", json=payload)
    second = client.post("/v1/submissions", json=payload)
    assert first.json()["duplicate"] is False
    assert second.json()["duplicate"] is True
    demand = client.get("/v1/submissions/demand")
    assert demand.status_code == 200
    assert demand.json()[0]["demand_count"] == 2


def test_correction_submission_validation():
    client, path = make_client()
    invalid = client.post("/v1/submissions/correction", json={
        "gtin": "5601312180692",
        "correction_gtin": "abc",
        "source_type": "correction",
    })
    assert invalid.status_code == 422


def test_admin_coverage_requires_auth_and_marks_targets_unmeasured():
    os.environ["APP_ADMIN_TOKEN"] = "test-admin-token"
    client, path = make_client()
    unauthorized = client.get("/v1/admin/coverage")
    assert unauthorized.status_code == 401
    authorized = client.get(
        "/v1/admin/coverage",
        headers={"Authorization": "Bearer test-admin-token"},
    )
    assert authorized.status_code == 200
    report = authorized.json()
    assert report["market_target"] == "PT"
    assert report["false_green"] == "unmeasured"
    assert report["coverage_status"] == "unmeasured"


def test_certification_requires_auth_and_scope():
    os.environ["APP_ADMIN_TOKEN"] = "test-admin-token"
    client, path = make_client()

    unauthorized = client.post(
        "/v1/admin/certifications",
        json={"issuer": "Fixture Authority", "certificate_ref": "CERT-1", "gtin": "012345678905", "market": "PT"},
    )
    assert unauthorized.status_code == 401

    created = client.post(
        "/v1/admin/certifications",
        headers={"Authorization": "Bearer test-admin-token"},
        json={"issuer": "Fixture Authority", "certificate_ref": "CERT-1", "gtin": "012345678905", "market": "PT"},
    )
    assert created.status_code == 200
    certification_id = created.json()["id"]

    verified = client.patch(
        f"/v1/admin/certifications/{certification_id}",
        headers={"Authorization": "Bearer test-admin-token"},
        json={"action": "verify", "reviewer": "reviewer"},
    )
    assert verified.status_code == 200

    product = client.post("/v1/products", json={
        "gtin": "012345678905",
        "market": "PT",
        "name": "Fixture",
    })
    assert product.status_code == 200
    resolved = client.get("/v1/products/resolve", params={"gtin": "012345678905"})
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "certified"
