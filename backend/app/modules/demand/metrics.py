from collections import Counter

from app.modules.evidence.service import WINDOW_START, WINDOW_END, load_seed


def pct(part, whole):
    return round(part / whole * 100, 1) if whole else None


def access_metrics(department_id="D001"):
    bookings = [
        b for b in load_seed("booking_records")
        if b["department_id"] == department_id
        and WINDOW_START <= b["date"] <= WINDOW_END
    ]
    total = len(bookings)
    status = Counter(b["status"] for b in bookings)
    abandoned = [b for b in bookings if b["status"] == "abandoned"]

    # Abandoned attempts grouped by recorded reason; missing reason stays visible
    by_barrier = Counter(b["barrier"] or "not_recorded" for b in abandoned)

    survey = next(
        (s for s in load_seed("survey_aggregates")
         if s["department_id"] == department_id),
        None,
    )
    survey_out = None
    if survey:
        survey_out = {
            "invited": survey["invited"],
            "responses": survey["responses"],
            "response_rate_pct": pct(survey["responses"], survey["invited"]),
            "reported_unmet_need": survey["reported_unmet_need"],
            "unmet_share_of_respondents_pct": pct(
                survey["reported_unmet_need"], survey["responses"]
            ),
        }

    reason = (
        "Requires survey counts for 'requested support' and 'received "
        "support', which are not in the current dataset."
    )
    return {
        "department_id": department_id,
        "period_start": WINDOW_START,
        "period_end": WINDOW_END,
        "booking_attempts": total,
        "booked": status.get("booked", 0),
        "abandoned": status.get("abandoned", 0),
        "pending": status.get("pending", 0),
        "booking_completion_rate_pct": pct(status.get("booked", 0), total),
        "abandonment_rate_pct": pct(status.get("abandoned", 0), total),
        "abandoned_by_barrier": dict(by_barrier),
        "survey": survey_out,
        "not_available": [
            {"metric": "True Service Coverage", "reason": reason},
            {"metric": "Unreported Demand Rate", "reason": reason},
            {"metric": "Unmet Demand Metric", "reason": reason},
        ],
        "synthetic": True,
    }