"""Shared input-validation helpers for platform and dashboard endpoints."""

from datetime import date
import re

from fastapi import HTTPException

DEPARTMENT_ID_PATTERN = re.compile(r"^D(00[1-9]|01[0-2])$")


def validate_department_id(department_id: str | None) -> str | None:
    """Ensure department_id matches D001-D012 when provided."""
    if department_id is None:
        return None
    normalized = department_id.strip().upper()
    if not DEPARTMENT_ID_PATTERN.match(normalized):
        raise HTTPException(
            status_code=400,
            detail="department_id must be between D001 and D012.",
        )
    return normalized


def validate_date_range(
    start_date: str | None,
    end_date: str | None,
) -> tuple[date | None, date | None]:
    """Parse ISO dates and ensure start_date is not after end_date."""
    parsed_start: date | None = None
    parsed_end: date | None = None

    try:
        if start_date:
            parsed_start = date.fromisoformat(start_date)
        if end_date:
            parsed_end = date.fromisoformat(end_date)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail="Dates must use ISO 8601 format (YYYY-MM-DD).",
        ) from exc

    if parsed_start and parsed_end and parsed_start > parsed_end:
        raise HTTPException(
            status_code=400,
            detail="start_date cannot be after end_date.",
        )
    return parsed_start, parsed_end
