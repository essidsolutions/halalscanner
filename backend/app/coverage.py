def build_coverage_report(db) -> dict:
    from . import models

    product_count = db.query(models.Product).count()
    submission_count = db.query(models.Submission).count()
    pending_count = db.query(models.Submission).filter(
        models.Submission.status == "pending",
    ).count()
    approved_count = db.query(models.Submission).filter(
        models.Submission.status == "approved",
    ).count()
    assessment_count = db.query(models.Assessment).count()
    certified_count = db.query(models.Assessment).filter(
        models.Assessment.status == "certified",
    ).count()

    return {
        "market_target": "PT",
        "target_distinct_items": 100,
        "observed_distinct_products": product_count,
        "valid_scan_sample": 0,
        "exact_identity_hits": 0,
        "usable_ingredient_lists": 0,
        "assessed_outcomes": assessment_count,
        "verified_certificates": certified_count,
        "submissions": submission_count,
        "pending_submissions": pending_count,
        "approved_submissions": approved_count,
        "false_green": "unmeasured",
        "coverage_status": "unmeasured",
        "targets": {
            "identification": "90%",
            "ingredients": "80%",
        },
    }
