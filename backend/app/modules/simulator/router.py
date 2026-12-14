from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.auth import LeadershipUser, enforce_university_scope, get_leadership_user
from app.database import get_db

from .finding_provider import get_simulator_findings, get_validated_finding
from .repository import (
    get_simulation,
    save_simulation,
    simulation_to_response,
    verify_simulation_operationally,
)
from .schemas import (
    ScenarioComparisonRequest,
    ScenarioComparisonResponse,
    SimulationRequest,
    SimulationResponse,
    VerifySimulationRequest,
)
from .service import compare_scenarios


def require_simulator_leadership(
    university_id: Annotated[str | None, Query()] = None,
    user: LeadershipUser = Depends(get_leadership_user),
) -> LeadershipUser:
    enforce_university_scope(user, university_id or "UNI001")
    return user


router = APIRouter(
    prefix="/api",
    dependencies=[Depends(require_simulator_leadership)],
    tags=["Intervention Simulator"],
)


@router.post(
    "/simulator/compare",
    response_model=ScenarioComparisonResponse,
)
def compare_interventions(
    request: ScenarioComparisonRequest,
):
    try:
        return compare_scenarios(
            department_id=request.department_id,
            strategy=request.strategy,
            weekly_demand=request.weekly_demand,
            recovered_demand=request.recovered_demand,
            weeks=request.weeks,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.post(
    "/simulate",
    response_model=SimulationResponse,
)
def simulate_intervention(
    request: SimulationRequest,
    db: Session = Depends(get_db),
):
    finding = get_validated_finding(
        db,
        request.finding_id,
        department_id=request.department_id,
    )
    try:
        simulation = save_simulation(
            db=db,
            finding_id=request.finding_id,
            department_id=request.department_id,
            strategy=request.strategy,
            validated_finding=finding,
            scenario=request.scenario,
            weekly_demand=request.weekly_demand,
            recovered_demand=request.recovered_demand,
            weeks=request.weeks,
        )
        return simulation_to_response(simulation)
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.post(
    "/simulations/{simulation_id}/verify",
    response_model=SimulationResponse,
)
def verify_simulation(
    simulation_id: str,
    payload: VerifySimulationRequest,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(require_simulator_leadership),
):
    simulation = verify_simulation_operationally(
        db=db,
        simulation_id=simulation_id,
        confirm_prerequisites=payload.confirm_prerequisites,
        confirm_assumptions=payload.confirm_assumptions,
        verification_notes=payload.verification_notes,
        reviewer_id=user.user_id,
        reviewer_name=user.name,
        reviewer_role=user.role,
        university_id=user.university_id,
        expected_strategy=payload.expected_strategy,
        expected_scenario=payload.expected_scenario,
        expected_weekly_capacity=payload.expected_weekly_capacity,
        expected_projected_backlog=payload.expected_projected_backlog,
    )
    return simulation_to_response(simulation)


@router.get(
    "/simulations/{simulation_id}",
    response_model=SimulationResponse,
)
def retrieve_simulation(
    simulation_id: str,
    db: Session = Depends(get_db),
):
    simulation = get_simulation(
        db,
        simulation_id,
    )
    if simulation is None:
        raise HTTPException(
            status_code=404,
            detail="Simulation not found",
        )
    return simulation_to_response(simulation)


@router.get("/simulator/findings")
def simulator_findings(
    department_id: Annotated[str | None, Query()] = "D001",
    start_date: Annotated[str | None, Query()] = None,
    end_date: Annotated[str | None, Query()] = None,
    db: Session = Depends(get_db),
):
    return get_simulator_findings(
        db,
        department_id=department_id,
        start_date=start_date,
        end_date=end_date,
    )
