from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SimulationRecord(Base):
    """Persisted simulation snapshot (consumed from Member 3 or scenario fixture)."""

    __tablename__ = "simulations"

    simulation_id: Mapped[str] = mapped_column(String(30), primary_key=True)
    finding_id: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    department_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("departments.id"), nullable=False, index=True
    )
    strategy: Mapped[str] = mapped_column(String(100), nullable=False)
    projected_weekly_capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    projected_wait_days: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_cost: Mapped[str] = mapped_column(String(30), default="low")
    feasible: Mapped[bool] = mapped_column(Boolean, default=True)
    assumptions: Mapped[list] = mapped_column(JSON, default=list)
    scenario_id: Mapped[str | None] = mapped_column(String(30), nullable=True)
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class Intervention(Base):
    """Approved human-in-the-loop institutional intervention linking finding -> simulation -> task."""

    __tablename__ = "interventions"

    intervention_id: Mapped[str] = mapped_column(String(30), primary_key=True)
    simulation_id: Mapped[str] = mapped_column(
        String(30), ForeignKey("simulations.simulation_id"), nullable=False, index=True
    )
    finding_id: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    department_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("departments.id"), nullable=False, index=True
    )
    task_id: Mapped[str] = mapped_column(String(30), nullable=False, unique=True)
    status: Mapped[str] = mapped_column(String(30), default="approved")
    approved_by: Mapped[str] = mapped_column(String(120), default="Director of Student Wellbeing")
    approval_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    scenario_id: Mapped[str | None] = mapped_column(String(30), nullable=True)
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)
    approved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class InstitutionalTask(Base):
    """Reverse-ticketing institutional action item with ServiceNow integration metadata."""

    __tablename__ = "institutional_tasks"

    task_id: Mapped[str] = mapped_column(String(30), primary_key=True)
    intervention_id: Mapped[str] = mapped_column(
        String(30), ForeignKey("interventions.intervention_id"), nullable=False, index=True
    )
    finding_id: Mapped[str] = mapped_column(String(30), nullable=False)
    simulation_id: Mapped[str] = mapped_column(String(30), nullable=False)
    department_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("departments.id"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending")
    due_date: Mapped[str] = mapped_column(String(20), nullable=False)
    external_ticket_number: Mapped[str] = mapped_column(String(40), nullable=False)
    integration_mode: Mapped[str] = mapped_column(String(30), default="MOCK_SERVICENOW")
    scenario_id: Mapped[str | None] = mapped_column(String(30), nullable=True)
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class RecoveryOutcome(Base):
    """Post-intervention demand recovery measurement comparing baseline, projected, and observed metrics."""

    __tablename__ = "recovery_outcomes"

    outcome_id: Mapped[str] = mapped_column(String(30), primary_key=True)
    intervention_id: Mapped[str] = mapped_column(
        String(30), ForeignKey("interventions.intervention_id"), nullable=False, index=True
    )
    finding_id: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    simulation_id: Mapped[str] = mapped_column(String(30), nullable=False)
    task_id: Mapped[str] = mapped_column(String(30), nullable=False)
    department_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("departments.id"), nullable=False, index=True
    )

    before_wait_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    before_abandoned_attempts: Mapped[int | None] = mapped_column(Integer, nullable=True)
    before_booking_attempts: Mapped[int | None] = mapped_column(Integer, nullable=True)
    before_period_start: Mapped[str | None] = mapped_column(String(20), nullable=True)
    before_period_end: Mapped[str | None] = mapped_column(String(20), nullable=True)

    projected_wait_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    projected_weekly_capacity: Mapped[int | None] = mapped_column(Integer, nullable=True)

    after_wait_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    after_abandoned_attempts: Mapped[int | None] = mapped_column(Integer, nullable=True)
    after_booking_attempts: Mapped[int | None] = mapped_column(Integer, nullable=True)
    after_period_start: Mapped[str | None] = mapped_column(String(20), nullable=True)
    after_period_end: Mapped[str | None] = mapped_column(String(20), nullable=True)

    reassessment_required: Mapped[bool] = mapped_column(Boolean, default=False)
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    reassessed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    scenario_id: Mapped[str | None] = mapped_column(String(30), nullable=True)
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)