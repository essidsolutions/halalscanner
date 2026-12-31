from datetime import datetime

from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from .database import Base


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (UniqueConstraint("gtin", "market", name="uq_products_gtin_market"),)

    id = Column(Integer, primary_key=True)
    gtin = Column(Text, nullable=False)
    market = Column(String(16), nullable=True)
    name = Column(Text, nullable=True)
    brand = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    observations = relationship("ProductObservation", back_populates="product", cascade="all, delete-orphan")
    assessments = relationship("Assessment", back_populates="product", cascade="all, delete-orphan")


class ProductObservation(Base):
    __tablename__ = "product_observations"

    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    source = Column(String(64), nullable=False)
    source_id = Column(String(128), nullable=True)
    source_version = Column(String(64), nullable=True)
    name = Column(Text, nullable=True)
    brand = Column(Text, nullable=True)
    ingredients_original = Column(Text, nullable=True)
    ingredients_json = Column(JSON, nullable=True)
    observed_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    product = relationship("Product", back_populates="observations")


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(32), nullable=False)
    review_state = Column(String(32), nullable=False, default="draft")
    rule_version = Column(String(64), nullable=True)
    reasons_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    product = relationship("Product", back_populates="assessments")


class Submission(Base):
    __tablename__ = "submissions"
    __table_args__ = (
        UniqueConstraint("gtin", "ingredients_original", name="uq_submission_identity"),
    )

    id = Column(Integer, primary_key=True)
    gtin = Column(Text, nullable=False)
    name = Column(Text, nullable=True)
    brand = Column(Text, nullable=True)
    ingredients_original = Column(Text, nullable=True)
    image_url = Column(Text, nullable=True)
    status = Column(String(32), nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    revision = Column(Integer, nullable=False, default=1)
    reviewer = Column(String(128), nullable=True)
    review_reason = Column(Text, nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    market = Column(String(16), nullable=True)
    correction_gtin = Column(Text, nullable=True)
    source_type = Column(String(32), nullable=False, default="missing")
    demand_count = Column(Integer, nullable=False, default=1)
    contact_hash = Column(String(128), nullable=True)


class ImportRun(Base):
    __tablename__ = "import_runs"

    id = Column(Integer, primary_key=True)
    source = Column(String(64), nullable=False)
    version = Column(String(64), nullable=False)
    checksum = Column(String(128), nullable=True)
    status = Column(String(32), nullable=False)
    distinct_products = Column(Integer, nullable=False, default=0)
    accepted_rows = Column(Integer, nullable=False, default=0)
    rejected_rows = Column(Integer, nullable=False, default=0)
    started_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    finished_at = Column(DateTime(timezone=True), nullable=True)


class ImportReject(Base):
    __tablename__ = "import_rejects"

    id = Column(Integer, primary_key=True)
    run_id = Column(Integer, ForeignKey("import_runs.id", ondelete="CASCADE"), nullable=False)
    source_row = Column(Text, nullable=True)
    reason = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)


class ModerationEvent(Base):
    __tablename__ = "moderation_events"

    id = Column(Integer, primary_key=True)
    submission_id = Column(Integer, ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False)
    action = Column(String(32), nullable=False)
    reviewer = Column(String(128), nullable=False)
    reason = Column(Text, nullable=True)
    revision = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)


class Certification(Base):
    __tablename__ = "certifications"

    id = Column(Integer, primary_key=True)
    issuer = Column(String(128), nullable=False)
    certificate_ref = Column(String(128), nullable=False)
    evidence_url = Column(Text, nullable=True)
    gtin = Column(Text, nullable=True)
    market = Column(String(16), nullable=True)
    formulation = Column(Text, nullable=True)
    valid_from = Column(DateTime(timezone=True), nullable=True)
    valid_to = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(32), nullable=False, default="pending")
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    reviewer = Column(String(128), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
