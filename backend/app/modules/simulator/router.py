from app.core.auth import get_leadership_user, enforce_university_scope, LeadershipUser
from fastapi import Depends as AuthDepends


def require_simulator_leadership(user: LeadershipUser = AuthDepends(get_leadership_user)):
    enforce_university_scope(user, "UNI001")
    return user

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database import get_db

from .schemas import (
    SimulationRequest,
    SimulationResponse,
    ScenarioComparisonRequest,
    ScenarioComparisonResponse
)

from .service import compare_scenarios

from .repository import (
    save_simulation,
    get_simulation,
    simulation_to_response
)

from .finding_provider import get_validated_finding


router = APIRouter(
    prefix="/api",
    dependencies=[AuthDepends(require_simulator_leadership)],
    tags=["Intervention Simulator"]
)


@router.post(
    "/simulator/compare",
    response_model=ScenarioComparisonResponse
)
def compare_interventions(
    request: ScenarioComparisonRequest
):

    try:

        return compare_scenarios(
            department_id=request.department_id,
            strategy=request.strategy,
            weekly_demand=request.weekly_demand,
            recovered_demand=request.recovered_demand,
            weeks=request.weeks
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error


@router.post(
    "/simulate",
    response_model=SimulationResponse
)
def simulate_intervention(
    request: SimulationRequest,
    db: Session = Depends(get_db)
):

    try:

        finding = get_validated_finding(
            db,
            request.finding_id
        )

        simulation = save_simulation(
            db=db,
            finding_id=request.finding_id,
            department_id=request.department_id,
            strategy=request.strategy,
            validated_finding=finding,
            scenario=request.scenario,
            weekly_demand=request.weekly_demand,
            recovered_demand=request.recovered_demand,
            weeks=request.weeks
        )

        return simulation_to_response(simulation)

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error


@router.get(
    "/simulations/{simulation_id}",
    response_model=SimulationResponse
)
def retrieve_simulation(
    simulation_id: str,
    db: Session = Depends(get_db)
):

    simulation = get_simulation(
        db,
        simulation_id
    )

    if simulation is None:

        raise HTTPException(
            status_code=404,
            detail="Simulation not found"
        )

    return simulation_to_response(simulation)

@router.get("/simulator/findings")
def simulator_findings(db: Session = Depends(get_db)):
    return [get_validated_finding(db, "F001")]
