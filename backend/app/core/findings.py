"""Canonical finding and departmental baseline resolution across BLINDSPOT modules."""

from __future__ import annotations

from datetime import date
import json
from pathlib import Path
from typing import Any

from fastapi import HTTPException

from app.core.validation import validate_date_range, validate_department_id
from app.modules.demand.service import build_finding
from app.modules.evidence.service import WINDOW_END, WINDOW_START, deduplicate_evidence, load_seed

ROOT_DIR = Path(__file__).resolve().parents[3]
SEED_DIR = ROOT_DIR / "data" / "seed"

# Findings supported by canonical synthetic operational + demand evidence.
# Only D001 currently has booking, referral, anonymous feedback, and intervention-option records.
CANONICAL_FINDING_DEFS: dict[str, dict[str, Any]] = {
    "F001": {
        "title": "Booking demand exceeds weekly appointment capacity",
        "supported_departments": ["D001"],
        "default_evidence_ids": ["E001", "E002"],
        "requires_intervention_options": True,
        "summary": "Counselling access gap driven by weekly demand exceeding 100 appointment slots and a 21-day median wait.",
    },
    "F002": {
        "title": "High administrative intake workload across counselling staff",
        "supported_departments": ["D001"],
        "default_evidence_ids": ["E001"],
        "requires_intervention_options": True,
        "summary": "Administrative intake hours (40 hrs/wk vs 50 productive hrs/wk) constrain clinical appointment availability.",
    },
    "F003": {
        "title": "Unfulfilled booking attempts and anonymous barrier signals",
        "supported_departments": ["D001"],
        "default_evidence_ids": ["E001", "E002", "E004", "E005"],
        "requires_intervention_options": False,
        "summary": "240 abandoned booking attempts and 180 anonymous barrier submissions require separate non-summed evidence tracking.",
    },
}


def _load_seed_json(filename: str) -> list[dict[str, Any]]:
    with (SEED_DIR / filename).open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _in_window(iso_date: str, start_str: str, end_str: str) -> bool:
    try:
        parsed = date.fromisoformat(iso_date)
        return date.fromisoformat(start_str) <= parsed <= date.fromisoformat(end_str)
    except ValueError:
        return False


def _supported_intervention_departments() -> set[str]:
    return {opt["department_id"] for opt in _load_seed_json("intervention_options.json")}


def resolve_validated_finding(
    finding_id: str,
    department_id: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> dict[str, Any]:
    """Resolve an evidence-backed canonical finding and strictly validate department scope."""
    normalized_finding = (finding_id or "").strip().upper()
    if normalized_finding not in CANONICAL_FINDING_DEFS:
        raise HTTPException(
            status_code=404,
            detail=f"Finding '{finding_id}' was not found in validated institutional findings.",
        )

    validated_dept = validate_department_id(department_id) or "D001"
    meta = CANONICAL_FINDING_DEFS[normalized_finding]
    if validated_dept not in meta["supported_departments"]:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Finding '{normalized_finding}' belongs to {', '.join(meta['supported_departments'])} "
                f"and is not supported for department '{validated_dept}'. "
                "Validated demand and intervention records currently exist for D001 only."
            ),
        )

    validate_date_range(start_date, end_date)
    period_start = start_date or WINDOW_START
    period_end = end_date or WINDOW_END

    try:
        base_finding, demand, reasons = build_finding(validated_dept)
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=503,
            detail="Demand module must be integrated to validate findings.",
        ) from exc

    kept_evidence, _ = deduplicate_evidence(load_seed("evidence_inputs"))
    kept_by_id = {ev["evidence_id"]: ev for ev in kept_evidence}
    finding_evidence_ids = [
        eid for eid in meta["default_evidence_ids"] if eid in kept_by_id
    ]
    if not finding_evidence_ids:
        raise HTTPException(
            status_code=409,
            detail=f"Finding '{normalized_finding}' has no deduplicated supporting evidence for '{validated_dept}'.",
        )

    referrals = _load_seed_json("referrals.json")
    bookings = _load_seed_json("booking_records.json")
    visible_referrals = sum(
        1
        for r in referrals
        if r["department_id"] == validated_dept and _in_window(r["date"], period_start, period_end)
    )
    abandoned_in_period = sum(
        1
        for b in bookings
        if b["department_id"] == validated_dept
        and b["status"] == "abandoned"
        and _in_window(b["date"], period_start, period_end)
    )

    return {
        **base_finding,
        "finding_id": normalized_finding,
        "department_id": validated_dept,
        "title": meta["title"],
        "summary": meta["summary"],
        "visible_referrals": visible_referrals,
        "abandoned_attempts": abandoned_in_period,
        "confirmed_unmet_requests": demand["confirmed_unmet_requests"],
        "possible_access_friction": demand["possible_access_friction"],
        "evidence_ids": finding_evidence_ids,
        "supported_departments": list(meta["supported_departments"]),
        "intervention_supported": validated_dept in _supported_intervention_departments(),
        "period_start": period_start,
        "period_end": period_end,
        "limitations": reasons
        + [
            "Demand-intelligence and intervention options are validated for D001 only in this synthetic dataset.",
        ],
        "synthetic": True,
    }


def list_validated_findings(
    department_id: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> list[dict[str, Any]]:
    """Return validated findings for the requested department without fabricating unsupported entries."""
    validated_dept = validate_department_id(department_id) or "D001"
    validate_date_range(start_date, end_date)
    if validated_dept != "D001":
        return []
    return [
        resolve_validated_finding(fid, department_id=validated_dept, start_date=start_date, end_date=end_date)
        for fid in ("F001", "F002", "F003")
    ]


def resolve_department_baseline(
    department_id: str,
    period_start: str = WINDOW_START,
    period_end: str = WINDOW_END,
) -> dict[str, Any]:
    """Derive baseline wait and booking-abandonment counts strictly from the matching department's data."""
    validated_dept = validate_department_id(department_id)
    if not validated_dept:
        raise HTTPException(status_code=400, detail="Valid department_id is required.")

    capacity_rows = [
        c
        for c in _load_seed_json("service_capacity.json")
        if c["department_id"] == validated_dept
        and period_start <= c["week_start"] <= period_end
    ]
    if not capacity_rows:
        capacity_rows = [
            c
            for c in _load_seed_json("service_capacity.json")
            if c["department_id"] == validated_dept
        ]
    latest_cap = max(capacity_rows, key=lambda c: c["week_start"]) if capacity_rows else None

    bookings = [
        b
        for b in _load_seed_json("booking_records.json")
        if b["department_id"] == validated_dept
        and period_start <= b["date"] <= period_end
    ]
    before_booking_attempts = len(bookings) if bookings else None
    before_abandoned_attempts = (
        sum(1 for b in bookings if b["status"] == "abandoned")
        if bookings
        else None
    )

    return {
        "department_id": validated_dept,
        "before_wait_days": latest_cap["current_wait_days"] if latest_cap else None,
        "before_abandoned_attempts": before_abandoned_attempts,
        "before_booking_attempts": before_booking_attempts,
        "before_period_start": period_start,
        "before_period_end": period_end,
    }


def verify_outcome_baseline(
    department_id: str,
    before_wait_days: int | None,
    before_abandoned_attempts: int | None,
    before_booking_attempts: int | None,
    before_period_start: str | None,
    before_period_end: str | None,
) -> tuple[bool, str]:
    """Verify baseline measurements and dates match actual department evidence."""
    if not before_period_start or not before_period_end:
        return False, "Baseline reporting period dates are missing."
    try:
        start_dt = date.fromisoformat(before_period_start)
        end_dt = date.fromisoformat(before_period_end)
    except ValueError:
        return False, "Baseline reporting period dates are invalid."
    if end_dt < start_dt:
        return False, "Baseline reporting period end precedes start."

    expected = resolve_department_baseline(
        department_id=department_id,
        period_start=before_period_start,
        period_end=before_period_end,
    )
    if (
        expected["before_wait_days"] is None
        or expected["before_booking_attempts"] is None
        or expected["before_booking_attempts"] <= 0
        or expected["before_abandoned_attempts"] is None
    ):
        return (
            False,
            f"No supporting department booking/wait evidence exists for {department_id} in {before_period_start} to {before_period_end}.",
        )

    if (
        before_wait_days != expected["before_wait_days"]
        or before_abandoned_attempts != expected["before_abandoned_attempts"]
        or before_booking_attempts != expected["before_booking_attempts"]
    ):
        return (
            False,
            f"Baseline measurements do not match canonical {department_id} evidence for {before_period_start} to {before_period_end}.",
        )
    return True, f"Baseline verified against {department_id} operational evidence ({before_period_start} to {before_period_end})."
