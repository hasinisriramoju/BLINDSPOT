from fastapi import APIRouter, HTTPException

from .schemas import (
    ScenarioComparisonRequest,
    ScenarioComparisonResponse
)

from .service import compare_scenarios


router = APIRouter(
    prefix="/api",
    tags=["Intervention Simulator"]
)


@router.post(
    "/simulator/compare",
    response_model=ScenarioComparisonResponse
)
def compare_interventions(request: ScenarioComparisonRequest):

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