"""Resolve validated, evidence-backed institutional findings across modules."""

from sqlalchemy.orm import Session

from app.core.findings import list_validated_findings, resolve_validated_finding


def get_validated_finding(
    db: Session,
    finding_id: str,
    department_id: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> dict:
    """Validate that finding_id exists and belongs to the target department."""
    _ = db
    return resolve_validated_finding(
        finding_id=finding_id,
        department_id=department_id,
        start_date=start_date,
        end_date=end_date,
    )


def get_simulator_findings(
    db: Session,
    department_id: str | None = "D001",
    start_date: str | None = None,
    end_date: str | None = None,
) -> list[dict]:
    """Return validated findings eligible for simulation in the given department."""
    _ = db
    return list_validated_findings(
        department_id=department_id,
        start_date=start_date,
        end_date=end_date,
    )
