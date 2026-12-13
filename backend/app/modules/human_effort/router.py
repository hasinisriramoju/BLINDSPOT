from typing import Annotated

from fastapi import APIRouter, Depends as AuthDepends, HTTPException, Query

from app.core.auth import LeadershipUser, enforce_university_scope, get_leadership_user


def require_simulator_leadership(
    university_id: Annotated[str | None, Query()] = None,
    user: LeadershipUser = AuthDepends(get_leadership_user),
):
    enforce_university_scope(user, university_id or "UNI001")
    return user

from .schemas import (
    DepartmentCapacity,
    DepartmentEffort
)

from .service import (
    get_department_capacity,
    get_department_effort,
    get_all_department_effort
)


router = APIRouter(
    prefix="/api",
    dependencies=[AuthDepends(require_simulator_leadership)],
    tags=["Human Effort Intelligence"]
)


@router.get(
    "/capacity",
    response_model=list[DepartmentCapacity]
)
def capacity():

    return get_department_capacity()


@router.get(
    "/human-effort",
    response_model=list[DepartmentEffort]
)
def all_department_effort():

    return get_all_department_effort()


@router.get(
    "/human-effort/{department_id}",
    response_model=DepartmentEffort
)
def department_effort(department_id: str):

    try:
        return get_department_effort(
            department_id
        )

    except ValueError as error:

        raise HTTPException(
            status_code=404,
            detail=str(error)
        ) from error