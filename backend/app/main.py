import os

from fastapi import Depends, FastAPI, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from . import models
from .schemas import ProductCreate, ProductOut, SubmissionCreate

app = FastAPI(title="HalalScanner API", version="0.1.0")
Base.metadata.create_all(bind=engine)


@app.get("/health/live")
def liveness():
    return {"status": "ok"}


@app.get("/health/ready")
def readiness(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "ok"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail="database unavailable") from exc


@app.get("/v1/products/resolve")
def resolve_gtin(gtin: str = Query(..., min_length=8, max_length=14), db: Session = Depends(get_db)):
    if not gtin.isdigit():
        raise HTTPException(status_code=422, detail="GTIN must contain digits only")
    product = db.query(models.Product).filter(models.Product.gtin == gtin).first()
    if not product:
        return {
            "gtin": gtin,
            "status": "not_found",
            "reasons": ["No exact product record was found"],
            "sources_checked": ["local catalog"],
        }
    assessment = db.query(models.Assessment).filter(
        models.Assessment.product_id == product.id,
        models.Assessment.review_state == "approved",
    ).order_by(models.Assessment.updated_at.desc()).first()
    status = assessment.status if assessment else "unknown"
    return {
        "gtin": gtin,
        "name": product.name,
        "brand": product.brand,
        "market": product.market,
        "status": status,
        "reasons": assessment.reasons_json if assessment else ["No reviewed assessment exists"],
        "sources_checked": ["local catalog"],
    }


@app.post("/v1/products")
def upsert_product(payload: ProductCreate, db: Session = Depends(get_db)):
    if not payload.gtin.isdigit():
        raise HTTPException(status_code=422, detail="GTIN must contain digits only")
    product = db.query(models.Product).filter(
        models.Product.gtin == payload.gtin,
        models.Product.market == payload.market,
    ).first()
    if not product:
        product = models.Product(
            gtin=payload.gtin,
            market=payload.market,
            name=payload.name,
            brand=payload.brand,
        )
        db.add(product)
        db.flush()
    else:
        if payload.name:
            product.name = payload.name
        if payload.brand:
            product.brand = payload.brand
    observation = models.ProductObservation(
        product_id=product.id,
        source=payload.source,
        name=payload.name,
        brand=payload.brand,
        ingredients_original=payload.ingredients_original,
        ingredients_json=None,
    )
    db.add(observation)
    db.commit()
    db.refresh(product)
    return {"id": product.id, "gtin": product.gtin, "market": product.market}


@app.post("/v1/submissions")
def submit_product(payload: SubmissionCreate, db: Session = Depends(get_db)):
    if not payload.gtin.isdigit():
        raise HTTPException(status_code=422, detail="GTIN must contain digits only")
    existing = db.query(models.Submission).filter(
        models.Submission.gtin == payload.gtin,
        models.Submission.ingredients_original == payload.ingredients_original,
    ).first()
    if existing:
        return {"id": existing.id, "status": "pending", "duplicate": True}
    submission = models.Submission(
        gtin=payload.gtin,
        name=payload.name,
        brand=payload.brand,
        ingredients_original=payload.ingredients_original,
        image_url=payload.image_url,
        status="pending",
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)
    return {"id": submission.id, "status": "pending", "duplicate": False}
