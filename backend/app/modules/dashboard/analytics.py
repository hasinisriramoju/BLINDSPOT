"""Pure, deterministic analytical calculations for Module 01 (Command Center).

All functions are side-effect free and handle zero denominators, missing
records, negative durations, and deduplication safely without inventing data.
"""

from collections.abc import Iterable
import statistics
from typing import Any


def calculate_referral_growth(
    current_count: int,
    previous_count: int,
) -> tuple[float | None, str | None]:
    """Return ((current - previous) / previous) * 100, or (None, reason) when previous == 0."""
    if previous_count < 0 or current_count < 0:
        return None, "Negative referral counts are invalid."
    if previous_count == 0:
        return None, "Previous reporting period has zero referrals; growth rate unavailable."
    growth = round((current_count - previous_count) / previous_count * 100, 2)
    return growth, None


def calculate_first_appointment_wait(
    booking_records: Iterable[dict[str, Any]],
) -> dict[str, Any]:
    """Compute median elapsed days for valid completed first appointments only.

    Excludes cancelled, abandoned, pending, follow-up, missing-timestamp, and
    negative-duration records.
    """
    valid_waits: list[float] = []
    invalid_negative_count = 0
    excluded_missing_count = 0

    for record in booking_records:
        if record.get("status") != "booked":
            continue
        if record.get("is_followup"):
            continue
        wait = record.get("wait_days")
        if wait is None:
            excluded_missing_count += 1
            continue
        wait_num = float(wait)
        if wait_num < 0:
            invalid_negative_count += 1
            continue
        valid_waits.append(wait_num)

    median_wait: float | None = (
        round(float(statistics.median(valid_waits)), 2) if valid_waits else None
    )
    return {
        "median_days": median_wait,
        "sample_size": len(valid_waits),
        "invalid_negative_count": invalid_negative_count,
        "excluded_missing_count": excluded_missing_count,
    }


def count_deduplicated_waiting_list(
    records: Iterable[dict[str, Any]],
    id_field: str = "booking_id",
) -> int:
    """Count unique unresolved eligible requests in the active queue."""
    seen: set[str] = set()
    for record in records:
        if record.get("status") != "pending":
            continue
        key = str(record.get("journey_id") or record.get(id_field) or "")
        if key:
            seen.add(key)
    return len(seen)


def calculate_capacity_pressure(
    incoming_requests: float | int | None,
    available_slots: float | int | None,
) -> dict[str, float | int | None]:
    """Compute weekly shortage and capacity-pressure percentage safely.

    Shortage = max(0, incoming - available)
    Pressure (%) = (incoming / available) * 100 (None if available <= 0 or missing)
    """
    if incoming_requests is None or available_slots is None:
        return {"shortage": None, "pressure_percent": None, "pressure_ratio": None}

    incoming = float(incoming_requests)
    available = float(available_slots)
    shortage = max(0, round(incoming - available))

    if available <= 0:
        return {"shortage": shortage, "pressure_percent": None, "pressure_ratio": None}

    ratio = round(incoming / available, 4)
    percent = round((incoming / available) * 100, 2)
    return {
        "shortage": shortage,
        "pressure_percent": percent,
        "pressure_ratio": ratio,
    }


PRIORITY_WEIGHT = {"high": 3, "medium": 2, "low": 1}
EVIDENCE_WEIGHT = {"observed": 4, "estimated": 3, "possible": 2, "unknown": 1}


def rank_priority_findings(
    findings: list[dict[str, Any]],
    completed_finding_ids: set[str] | None = None,
) -> list[dict[str, Any]]:
    """Deterministically rank findings by unresolved state, priority, and evidence strength.

    Uses transparent, explainable operational rules rather than clinical risk scoring or AI.
    """
    resolved_ids = completed_finding_ids or set()
    return sorted(
        findings,
        key=lambda f: (
            0 if f.get("id") not in resolved_ids else 1,
            -PRIORITY_WEIGHT.get(str(f.get("priority", "low")), 0),
            -EVIDENCE_WEIGHT.get(str(f.get("evidence_status", "unknown")), 0),
            str(f.get("id", "")),
        ),
    )

