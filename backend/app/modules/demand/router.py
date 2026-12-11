from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.modules.demand.models import SubmittedFeedback
from app.modules.demand.schemas import FeedbackIn
from app.modules.demand.service import build_finding

router = APIRouter(prefix="/api", tags=["demand"])


@router.post("/feedback", status_code=201)
def submit_feedback(payload: FeedbackIn, db: Session = Depends(get_db)):
    row = SubmittedFeedback(
        department_id=payload.department_id,
        category=payload.category,
        message=payload.message,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    # "N" marks form submissions, so they never clash with seeded IDs like FB0001
    return {"feedback_id": f"FBN{row.id:04d}", "status": "accepted"}


@router.get("/demand/findings")
def get_findings():
    finding, _, _ = build_finding("D001")
    return [finding]


# Extra endpoint (not in API_CONTRACTS.md yet): the four demand categories
@router.get("/demand/categories")
def get_categories():
    finding, demand, reasons = build_finding("D001")
    return {
        "finding_id": finding["finding_id"],
        "department_id": finding["department_id"],
        "categories": demand,
        "confidence": finding["confidence"],
        "confidence_reasons": reasons,
        "synthetic": True,
    }