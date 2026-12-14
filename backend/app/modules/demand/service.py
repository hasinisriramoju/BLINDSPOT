import json

from app.modules.evidence.service import (
    WINDOW_START,
    WINDOW_END,
    load_seed,
    deduplicate_evidence,
    find_conflicts,
    count_abandoned,
    survey_coverage,
)

LEVELS = ["low", "moderate", "high"]

# Proposed rules (our own assumptions, shown to the director as limitations)
MIN_REPORTS_FOR_CONFIDENCE = 30


def in_window(date):
    return WINDOW_START <= date <= WINDOW_END


def downgrade(level):
    return LEVELS[max(0, LEVELS.index(level) - 1)]


def classify_demand(department_id, bookings, feedback, surveys):
    """Sort demand into four kinds. Never add them together."""
    abandoned = [
        b for b in bookings
        if b["department_id"] == department_id
        and b["status"] == "abandoned"
        and in_window(b["date"])
    ]
    # Proposed rule: abandoned because no slot existed = confirmed unmet request
    confirmed = [b for b in abandoned if b["barrier"] == "no_slots"]
    # Other abandoned bookings are only a possible friction signal
    possible = [b for b in abandoned if b["barrier"] != "no_slots"]

    reports = [
        f for f in feedback
        if f["department_id"] == department_id and in_window(f["date"])
    ]
    self_reported = [f for f in reports if f["unmet_need"]]

    survey = next((s for s in surveys if s["department_id"] == department_id), None)

    return {
        "confirmed_unmet_requests": len(confirmed),
        "possible_access_friction": len(possible),
        "self_reported_needs": {
            "anonymous_reports_with_unmet_need": len(self_reported),
            "survey_reported_unmet_need": survey["reported_unmet_need"] if survey else None,
            "survey_responses": survey["responses"] if survey else None,
        },
        "unknown_demand": None,  # never turned into a number
        "report_count": len(reports),
    }


def score_confidence(department_id, conflicts, coverage_rows, report_count):
    level = "high"
    reasons = []

    if any(c["department_id"] == department_id for c in conflicts):
        level = downgrade(level)
        reasons.append("Conflicting evidence values were found and flagged, not averaged.")

    cov = next((c for c in coverage_rows if c["department_id"] == department_id), None)
    if cov is None:
        level = downgrade(level)
        reasons.append("No survey data for this department.")
    elif cov["low_coverage"]:
        level = downgrade(level)
        reasons.append("Survey response count is low.")

    if report_count < MIN_REPORTS_FOR_CONFIDENCE:
        level = downgrade(level)
        reasons.append("Few anonymous reports available.")

    return level, reasons


def build_finding(department_id="D001"):
    bookings = load_seed("booking_records")
    feedback = load_seed("student_feedback")
    surveys = load_seed("survey_aggregates")
    referrals = load_seed("referrals")
    evidence = load_seed("evidence_inputs")

    kept, duplicates = deduplicate_evidence(evidence)
    conflicts = find_conflicts(kept)
    coverage = survey_coverage(surveys)
    demand = classify_demand(department_id, bookings, feedback, surveys)
    confidence, reasons = score_confidence(
        department_id, conflicts, coverage, demand["report_count"]
    )

    visible_referrals = sum(
        1 for r in referrals
        if r["department_id"] == department_id and in_window(r["date"])
    )

    finding = {
        "finding_id": "F001",
        "department_id": department_id,
        "title": "Counselling access gap",
        "visible_referrals": visible_referrals,
        "abandoned_attempts": count_abandoned(bookings, department_id),
        "anonymous_reports": demand["report_count"],
        "unknown_demand": None,
        "confidence": confidence,
        "evidence_ids": [
            e["evidence_id"] for e in kept if e["department_id"] == department_id
        ],
        "synthetic": True,
    }
    return finding, demand, reasons


if __name__ == "__main__":
    finding, demand, reasons = build_finding("D001")
    print("FINDING:", json.dumps(finding, indent=2))
    print("DEMAND CATEGORIES:", json.dumps(demand, indent=2))
    print("CONFIDENCE REASONS:", reasons)