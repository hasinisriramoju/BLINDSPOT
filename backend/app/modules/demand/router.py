from collections import defaultdict, deque
import hashlib
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import (
    LeadershipUser,
    enforce_university_scope,
    get_leadership_user,
)
from app.core.findings import list_validated_findings
from app.core.validation import validate_department_id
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
DepartmentQuery = Annotated[str | None, Query()]

# Proportionate in-memory abuse protection (per client window + rapid duplicate submission guard)
FEEDBACK_RATE_WINDOW_SECONDS = 60
FEEDBACK_MAX_SUBMISSIONS_PER_WINDOW = 10
_CLIENT_TIMESTAMPS: dict[str, deque[float]] = defaultdict(deque)
_RECENT_FINGERPRINTS: dict[str, float] = {}


def reset_feedback_rate_limiter() -> None:
    """Clear in-memory feedback rate-limit buckets (for isolated test runs)."""
    _CLIENT_TIMESTAMPS.clear()
    _RECENT_FINGERPRINTS.clear()


def _client_key(request: Request | None) -> str:
    if request is None:
        return "direct-call"
    forwarded = request.headers.get("x-forwarded-for") if hasattr(request, "headers") else None
    if forwarded:
        return forwarded.split(",")[0].strip()
    if getattr(request, "client", None) and getattr(request.client, "host", None):
        return str(request.client.host)
    return "unknown-client"


def _enforce_feedback_rate_limit(request: Request | None, payload: FeedbackIn) -> None:
    now = time.monotonic()
    cutoff = now - FEEDBACK_RATE_WINDOW_SECONDS
    client = _client_key(request)
    bucket = _CLIENT_TIMESTAMPS[client]
    while bucket and bucket[0] < cutoff:
        bucket.popleft()

    if len(bucket) >= FEEDBACK_MAX_SUBMISSIONS_PER_WINDOW:
        raise HTTPException(
            status_code=429,
            detail="Too many feedback submissions in a short period. Please wait a minute before submitting again.",
        )

    digest = hashlib.sha256(
        f"{client}:{payload.department_id}:{payload.category}:{payload.message}".encode("utf-8")
    ).hexdigest()
    # Prune expired fingerprints lazily
    expired = [k for k, ts in _RECENT_FINGERPRINTS.items() if ts < cutoff]
    for key in expired:
        del _RECENT_FINGERPRINTS[key]

    if digest in _RECENT_FINGERPRINTS:
        raise HTTPException(
            status_code=429,
            detail="Duplicate feedback submission detected within the last minute.",
        )

    bucket.append(now)
    _RECENT_FINGERPRINTS[digest] = now


# PUBLIC: students submit anonymous feedback without logging in
@router.post("/feedback", status_code=201)
def submit_feedback(
    payload: FeedbackIn,
    request: Request = None,  # type: ignore[assignment]
    db: Session = Depends(get_db),
):
    _enforce_feedback_rate_limit(request, payload)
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
    department_id: DepartmentQuery = None,
    university_id: UniversityQuery = None,
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    target_dept = validate_department_id(department_id) or "D001"
    if department_id is not None and target_dept != "D001":
        return list_validated_findings(department_id=target_dept)
    finding, _, _ = build_finding("D001")
    return [finding]


# Extra endpoint (not in API_CONTRACTS.md yet): the four demand categories
@router.get("/demand/categories")
def get_categories(
    department_id: DepartmentQuery = None,
    university_id: UniversityQuery = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    target_dept = validate_department_id(department_id) or "D001"
    finding, demand, reasons = build_finding(target_dept)

    # Live submissions from the feedback form (kept separate from seeded data)
    rows = db.execute(
        select(SubmittedFeedback.category, func.count())
        .where(SubmittedFeedback.department_id == finding["department_id"])
        .group_by(SubmittedFeedback.category)
    ).all()
    live_counts = {category: count for category, count in rows}
    live_total = sum(live_counts.values())
    shown, hidden = apply_suppression(live_counts)
    live_total_suppressed = hidden > 0 or (0 < live_total < MIN_GROUP_SIZE)

    return {
        "finding_id": finding["finding_id"] if target_dept == "D001" else None,
        "department_id": target_dept,
        "categories": demand,
        "live_submissions": {
            "total": None if live_total_suppressed else live_total,
            "total_suppressed": live_total_suppressed,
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
    department_id: DepartmentQuery = None,
    university_id: UniversityQuery = None,
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    target_dept = validate_department_id(department_id) or "D001"
    return access_metrics(target_dept)


@router.get("/demand/feedback-summary")
def get_feedback_summary(
    department_id: DepartmentQuery = None,
    university_id: UniversityQuery = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    target_dept = validate_department_id(department_id) or "D001"
    return feedback_summary(db, target_dept)