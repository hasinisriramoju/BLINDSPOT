import json
from collections import defaultdict
from pathlib import Path

SEED_DIR = Path(__file__).resolve().parents[4] / "data" / "seed"

WINDOW_START = "2026-11-10"
WINDOW_END = "2026-12-09"

# Proposed threshold (our own assumption, not an official rule)
LOW_COVERAGE_MIN_RESPONSES = 30


def load_seed(name):
    with open(SEED_DIR / f"{name}.json", encoding="utf-8") as file:
        return json.load(file)


def deduplicate_evidence(rows):
    """Same source_record_key = same underlying record, keep only the first."""
    kept, duplicates, seen = [], [], set()
    for row in rows:
        key = row["source_record_key"]
        if key in seen:
            duplicates.append(row["evidence_id"])
        else:
            seen.add(key)
            kept.append(row)
    return kept, duplicates


def find_conflicts(rows):
    """Same department, metric and period but different values = conflict.
    We flag it. We never average the values."""
    groups = defaultdict(list)
    for row in rows:
        key = (row["department_id"], row["metric"],
               row["period_start"], row["period_end"])
        groups[key].append(row)

    conflicts = []
    for (department_id, metric, _, _), items in groups.items():
        values = {item["value"] for item in items}
        if len(values) > 1:
            conflicts.append({
                "department_id": department_id,
                "metric": metric,
                "evidence_ids": [item["evidence_id"] for item in items],
                "values": sorted(values),
            })
    return conflicts


def count_abandoned(bookings, department_id):
    """Recount from raw booking records (the authoritative source)."""
    return sum(
        1 for b in bookings
        if b["department_id"] == department_id
        and b["status"] == "abandoned"
        and WINDOW_START <= b["date"] <= WINDOW_END
    )


def survey_coverage(surveys):
    """Response rate per department, plus a low-coverage warning."""
    result = []
    for s in surveys:
        invited, responses = s["invited"], s["responses"]
        rate = round(responses / invited * 100, 1) if invited else None
        result.append({
            "department_id": s["department_id"],
            "invited": invited,
            "responses": responses,
            "response_rate_pct": rate,
            "low_coverage": responses < LOW_COVERAGE_MIN_RESPONSES,
        })
    return result


if __name__ == "__main__":
    evidence = load_seed("evidence_inputs")
    bookings = load_seed("booking_records")
    surveys = load_seed("survey_aggregates")

    kept, duplicates = deduplicate_evidence(evidence)
    print("Duplicates removed:", duplicates)
    print("Conflicts flagged:", find_conflicts(kept))
    print("Abandoned bookings (raw count, D001):", count_abandoned(bookings, "D001"))
    for row in survey_coverage(surveys):
        if row["department_id"] in ("D001", "D009") or row["low_coverage"]:
            print(row)