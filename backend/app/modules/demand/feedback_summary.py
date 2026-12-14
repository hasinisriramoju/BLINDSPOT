from collections import Counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.demand.models import SubmittedFeedback
from app.modules.evidence.service import WINDOW_START, WINDOW_END, load_seed

# Proposed prototype rule from the spec: hide groups with fewer than 10 responses
MIN_GROUP_SIZE = 10


def apply_suppression(counts):
    shown = {k: v for k, v in counts.items() if v >= MIN_GROUP_SIZE}
    hidden = len(counts) - len(shown)
    return shown, hidden


def feedback_summary(db: Session, department_id: str = "D001"):
    seeded = [
        f for f in load_seed("student_feedback")
        if f["department_id"] == department_id
        and WINDOW_START <= f["date"] <= WINDOW_END
    ]
    window_total = len(seeded)
    shown, hidden = apply_suppression(Counter(f["category"] for f in seeded))
    window_total_suppressed = hidden > 0 or (0 < window_total < MIN_GROUP_SIZE)

    window_categories = [
        {
            "category": category,
            "count": count,
            "share_pct": (
                round(count / window_total * 100, 1)
                if window_total and not window_total_suppressed
                else None
            ),
        }
        for category, count in sorted(shown.items(), key=lambda kv: -kv[1])
    ]

    live_rows = db.execute(
        select(SubmittedFeedback.category, func.count())
        .where(SubmittedFeedback.department_id == department_id)
        .group_by(SubmittedFeedback.category)
    ).all()
    live_counts = {category: count for category, count in live_rows}
    live_total = sum(live_counts.values())
    live_shown, live_hidden = apply_suppression(live_counts)
    live_total_suppressed = live_hidden > 0 or (0 < live_total < MIN_GROUP_SIZE)

    return {
        "department_id": department_id,
        "period_start": WINDOW_START,
        "period_end": WINDOW_END,
        "min_group_size": MIN_GROUP_SIZE,
        "window": {
            "total": None if window_total_suppressed else window_total,
            "total_suppressed": window_total_suppressed,
            "categories": window_categories,
            "hidden_groups": hidden,
        },
        "live": {
            "total": None if live_total_suppressed else live_total,
            "total_suppressed": live_total_suppressed,
            "categories": [
                {"category": k, "count": v} for k, v in live_shown.items()
            ],
            "hidden_groups": live_hidden,
        },
        "limitations": [
            "Voluntary and self-selected: not a measure of how common these barriers are across all students.",
            "Reports are submissions, not unique students, and cannot be linked to bookings.",
            "Every seeded report is marked as an unmet need, so no unmet-need share is shown.",
            "Totals are withheld whenever category counts below 10 are suppressed to prevent subtraction inference.",
        ],
        "synthetic": True,
    }