from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.modules.demand.models import SubmittedFeedback
from app.modules.demand.schemas import FeedbackIn
from app.modules.demand.service import build_finding
from app.modules.demand.metrics import access_metrics
from app.modules.demand.feedback_summary import feedback_summary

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
def get_categories(db: Session = Depends(get_db)):
    finding, demand, reasons = build_finding("D001")

    # Live submissions from the feedback form (kept separate from seeded data)
    rows = db.execute(
        select(SubmittedFeedback.category, func.count())
        .where(SubmittedFeedback.department_id == finding["department_id"])
        .group_by(SubmittedFeedback.category)
    ).all()
    by_category = {category: count for category, count in rows}

    return {
        "finding_id": finding["finding_id"],
        "department_id": finding["department_id"],
        "categories": demand,
        "live_submissions": {
            "total": sum(by_category.values()),
            "by_category": by_category,
        },
        "confidence": finding["confidence"],
        "confidence_reasons": reasons,
        "synthetic": True,
    }
    

@router.get("/demand/access-metrics")
def get_access_metrics():
    return access_metrics("D001")


@router.get("/demand/feedback-summary")
def get_feedback_summary(db: Session = Depends(get_db)):
    return feedback_summary(db, "D001")