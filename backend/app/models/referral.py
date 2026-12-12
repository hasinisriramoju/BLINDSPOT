from sqlalchemy import Boolean, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Referral(Base):
    """Aggregate departmental referral record (no student identity)."""

    __tablename__ = "referrals"
    __table_args__ = (
        Index("idx_referrals_dept_period", "department_id", "period"),
        Index("idx_referrals_date", "date"),
    )

    referral_id: Mapped[str] = mapped_column(String(40), primary_key=True)
    university_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("universities.id"), nullable=False, default="UNI001"
    )
    department_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("departments.id"), nullable=False
    )
    date: Mapped[str] = mapped_column(String(20), nullable=False)
    period: Mapped[str] = mapped_column(String(20), nullable=False)
    synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
