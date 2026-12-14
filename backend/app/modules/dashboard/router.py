"""FastAPI router for Module 01 (Leadership Command Center)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.auth import (
    LeadershipUser,
    enforce_university_scope,
    get_leadership_user,
)
from app.core.validation import validate_date_range, validate_department_id
from app.database import get_db
from app.modules.dashboard.schemas import DashboardResponseSchema, FindingSchema
from app.modules.dashboard.service import get_dashboard_data, get_finding_detail

router = APIRouter(prefix="/api", tags=["dashboard"])


def _resolve_date_param(
    primary: str | None,
    alias_val: str | None,
    label: str,
) -> str | None:
    if primary and alias_val and primary != alias_val:
        raise HTTPException(
            status_code=400,
            detail=f"Conflicting {label} query parameters supplied.",
        )
    return primary or alias_val


@router.get("/dashboard", response_model=DashboardResponseSchema)
def get_dashboard(
    department_id: Annotated[str | None, Query()] = None,
    university_id: Annotated[str | None, Query()] = None,
    start_date: Annotated[str | None, Query()] = None,
    end_date: Annotated[str | None, Query()] = None,
    from_date: Annotated[str | None, Query(alias="from")] = None,
    to_date: Annotated[str | None, Query(alias="to")] = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
) -> DashboardResponseSchema:
    """Return aggregated institutional overview scoped strictly to authorized university."""
    authorized_uni = enforce_university_scope(user, university_id)
    validated_dept = validate_department_id(department_id)
    resolved_start = _resolve_date_param(start_date, from_date, "start date")
    resolved_end = _resolve_date_param(end_date, to_date, "end date")
    validate_date_range(resolved_start, resolved_end)

    return get_dashboard_data(
        db=db,
        university_id=authorized_uni,
        department_id=validated_dept,
        start_date=resolved_start,
        end_date=resolved_end,
    )


@router.get("/findings", response_model=list[FindingSchema])
def list_dashboard_findings(
    department_id: Annotated[str | None, Query()] = None,
    university_id: Annotated[str | None, Query()] = None,
    start_date: Annotated[str | None, Query()] = None,
    end_date: Annotated[str | None, Query()] = None,
    from_date: Annotated[str | None, Query(alias="from")] = None,
    to_date: Annotated[str | None, Query(alias="to")] = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
) -> list[FindingSchema]:
    """Return aggregated priority findings for the Evidence Drawer without raw student rows."""
    authorized_uni = enforce_university_scope(user, university_id)
    validated_dept = validate_department_id(department_id)
    resolved_start = _resolve_date_param(start_date, from_date, "start date")
    resolved_end = _resolve_date_param(end_date, to_date, "end date")
    validate_date_range(resolved_start, resolved_end)
    dashboard = get_dashboard_data(
        db=db,
        university_id=authorized_uni,
        department_id=validated_dept,
        start_date=resolved_start,
        end_date=resolved_end,
    )
    return dashboard.priority_findings


@router.get("/findings/{finding_id}")
def get_dashboard_finding_detail(
    finding_id: str,
    department_id: Annotated[str | None, Query()] = None,
    university_id: Annotated[str | None, Query()] = None,
    start_date: Annotated[str | None, Query()] = None,
    end_date: Annotated[str | None, Query()] = None,
    from_date: Annotated[str | None, Query(alias="from")] = None,
    to_date: Annotated[str | None, Query(alias="to")] = None,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
) -> dict:
    """Return a single finding and its deduplicated supporting evidence summaries."""
    authorized_uni = enforce_university_scope(user, university_id)
    validated_dept = validate_department_id(department_id)
    resolved_start = _resolve_date_param(start_date, from_date, "start date")
    resolved_end = _resolve_date_param(end_date, to_date, "end date")
    validate_date_range(resolved_start, resolved_end)
    return get_finding_detail(
        db=db,
        university_id=authorized_uni,
        finding_id=finding_id,
        department_id=validated_dept,
        start_date=resolved_start,
        end_date=resolved_end,
    )
