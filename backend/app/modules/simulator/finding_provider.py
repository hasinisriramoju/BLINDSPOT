"""Resolve Member 2's published, evidence-backed finding."""
from fastapi import HTTPException
from sqlalchemy.orm import Session


def get_validated_finding(db: Session, finding_id: str) -> dict:
    try:
        from app.modules.demand.service import build_finding
    except ModuleNotFoundError as exc:
        if exc.name in {"app.modules.demand", "app.modules.demand.service"}:
            raise HTTPException(503, "Demand module must be integrated first.") from exc
        raise
    finding, demand, _ = build_finding("D001")
    if finding["finding_id"] != finding_id:
        raise HTTPException(404, "Finding not found.")
    if finding["department_id"] != "D001" or not finding.get("evidence_ids"):
        raise HTTPException(409, "Finding lacks matching departmental evidence.")
    return {**finding, "confirmed_unmet_requests": demand["confirmed_unmet_requests"]}
