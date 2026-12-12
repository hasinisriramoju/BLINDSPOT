from datetime import datetime, timezone

from sqlalchemy import Boolean, Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class MetricSnapshot(Base):
    """Point-in-time or period-scoped institutional metric snapshot."""

    __tablename__ = "metric_snapshots"
    __table_args__ = (
        Index(
            "idx_metric_snapshots_lookup",
            "university_id",
            "metric_name",
            "period_start",
            "period_end",
        ),
    )

    snapshot_id: Mapped[str] = mapped_column(String(40), primary_key=True)
    university_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("universities.id"), nullable=False, default="UNI001"
    )
    department_id: Mapped[str | None] = mapped_column(
        String(20), ForeignKey("departments.id"), nullable=True
    )
    metric_name: Mapped[str] = mapped_column(String(80), nullable=False)
    period_start: Mapped[str] = mapped_column(String(20), nullable=False)
    period_end: Mapped[str] = mapped_column(String(20), nullable=False)
    numeric_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(40), nullable=False)
    sample_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source: Mapped[str] = mapped_column(String(80), nullable=False)
    evidence_status: Mapped[str] = mapped_column(String(20), nullable=False)
    synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
        default=lambda: datetime.now(timezone.utc).isoformat(),
    )
