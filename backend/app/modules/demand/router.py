from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import (
    LeadershipUser,
    enforce_university_scope,
    get_leadership_user,
)
from app.database import get_db
from app.modules.demand.feedback_summary import (
    MIN_GROUP_SIZE,
    apply_suppression,
    feedback_summary,
)
from app.modules.demand.metrics import access_metrics
from app.modules.demand.models import SubmittedFeedback
from app.modules.demand.schemas import FeedbackIn
from app.modules.demand.service import build_finding

router = APIRouter(prefix="/api", tags=["demand"])

UniversityQuery = Annotated[str | None, Query()]


# PUBLIC: students submit anonymous feedback without logging in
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


# PROTECTED: everything below needs leadership authentication and a valid
# university scope.
@router.get("/demand/findings")
def get_findings(
    university_id: UniversityQuery = None,
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    finding, _, _ = build_finding("D001")
    return [finding]


# Extra endpoint (not in API_CONTRACTS.md yet): the four demand categories
@router.get("/demand/categories")
def get_categories(
    university_id: UniversityQuery = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    finding, demand, reasons = build_finding("D001")

    # Live submissions from the feedback form (kept separate from seeded data)
    rows = db.execute(
        select(SubmittedFeedback.category, func.count())
        .where(SubmittedFeedback.department_id == finding["department_id"])
        .group_by(SubmittedFeedback.category)
    ).all()
    live_counts = {category: count for category, count in rows}
    shown, hidden = apply_suppression(live_counts)

    return {
        "finding_id": finding["finding_id"],
        "department_id": finding["department_id"],
        "categories": demand,
        "live_submissions": {
            "total": sum(live_counts.values()),
            "by_category": shown,
            "hidden_groups": hidden,
            "min_group_size": MIN_GROUP_SIZE,
        },
        "confidence": finding["confidence"],
        "confidence_reasons": reasons,
        "synthetic": True,
    }


@router.get("/demand/access-metrics")
def get_access_metrics(
    university_id: UniversityQuery = None,
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    return access_metrics("D001")


@router.get("/demand/feedback-summary")
def get_feedback_summary(
    university_id: UniversityQuery = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    return feedback_summary(db, "D001")