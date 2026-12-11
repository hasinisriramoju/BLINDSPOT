from fastapi import APIRouter

from app.modules.evidence.service import (
    load_seed, deduplicate_evidence, find_conflicts, survey_coverage,
)

router = APIRouter(prefix="/api", tags=["evidence"])

SOURCE_NOTES = {
    "booking_records": {
        "reliability": "High: raw system records, treated as authoritative in this scenario.",
        "assumptions": "An abandoned attempt means a booking was started but not completed.",
        "limitations": "Counts attempts, not unique students. Abandonment alone does not prove a need.",
    },
    "student_feedback": {
        "reliability": "Moderate: voluntary and anonymous, so respondents are self-selected.",
        "assumptions": "Each report is a separate submission.",
        "limitations": "Cannot be linked to bookings. Reports are not unique students.",
    },
    "booking_export_copy": {
        "reliability": "Duplicate: copy of the same booking record.",
        "assumptions": "Same source_record_key means the same underlying record.",
        "limitations": "Excluded from counts to avoid double-counting.",
    },
    "manual_summary": {
        "reliability": "Low: disagrees with the raw booking records.",
        "assumptions": "None verified.",
        "limitations": "Flagged as a conflict. It is not averaged with other values.",
    },
    "survey_aggregates": {
        "reliability": "Low where few people responded.",
        "assumptions": "Respondents differ from non-respondents in unknown ways.",
        "limitations": "Non-respondents are unknown, not assumed to need help.",
    },
}


@router.get("/evidence")
def get_evidence():
    rows = load_seed("evidence_inputs")
    kept, duplicates = deduplicate_evidence(rows)
    conflicts = find_conflicts(kept)
    conflict_ids = {i for c in conflicts for i in c["evidence_ids"]}
    low_coverage = {
        c["department_id"]
        for c in survey_coverage(load_seed("survey_aggregates"))
        if c["low_coverage"]
    }

    result = []
    for row in rows:
        if row["evidence_id"] in duplicates:
            status = "duplicate"
        elif row["evidence_id"] in conflict_ids:
            status = "conflict"
        elif row["source"] == "survey_aggregates" and row["department_id"] in low_coverage:
            status = "low_coverage"
        else:
            status = "ok"
        notes = SOURCE_NOTES.get(row["source"], {})
        result.append({**row, "status": status, **notes})
    return result