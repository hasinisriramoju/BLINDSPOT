from typing import Literal
from pydantic import BaseModel, Field


class SimulationRequest(BaseModel):
    finding_id: str = Field(min_length=1)
    department_id: str = Field(pattern=r"^D00[1-9]$|^D01[0-2]$")

    strategy: Literal[
        "redistribute_workload",
        "hire_additional_staff",
        "reduce_paperwork"
    ]


    scenario: Literal["do_nothing", "recover_demand_only", "increase_capacity_only", "combined"] = "increase_capacity_only"
    weekly_demand: int = Field(default=0, ge=0)
    recovered_demand: int = Field(default=0, ge=0)
    weeks: int = Field(default=4, ge=1, le=12)


class SimulationResponse(BaseModel):
    simulation_id: str
    finding_id: str
    department_id: str
    strategy: str
    projected_weekly_capacity: int
    projected_wait_days: int | None
    estimated_cost: Literal["low", "medium", "high"]
    feasible: bool
    assumptions: list[str]
    scenario: str | None = None
    projected_backlog: int | None = None
    operationally_verified: bool = False
    within_budget: bool | None = None
    recovery_cost_unknown: bool = False
    operational_review: dict | None = None
    is_fixture: bool = False
    synthetic: bool = True


class VerifySimulationRequest(BaseModel):
    confirm_prerequisites: bool = Field(
        description="Authorized user confirms staffing/operational prerequisites were reviewed."
    )
    confirm_assumptions: bool = Field(
        description="Authorized user confirms documented model assumptions and limitations were reviewed."
    )
    verification_notes: str = Field(min_length=5, max_length=1000)
    expected_strategy: str | None = None
    expected_scenario: str | None = None
    expected_weekly_capacity: int | None = None
    expected_projected_backlog: int | None = None


class ScenarioComparisonRequest(BaseModel):
    department_id: str = Field(pattern=r"^D00[1-9]$|^D01[0-2]$")

    strategy: Literal[
        "redistribute_workload",
        "hire_additional_staff",
        "reduce_paperwork"
    ] = "redistribute_workload"

    weekly_demand: int = Field(ge=0)
    recovered_demand: int = Field(ge=0)
    weeks: int = Field(default=4, ge=1, le=12)


class ScenarioResult(BaseModel):
    scenario: str
    initial_backlog: int
    projected_backlog: int
    weekly_capacity: int
    recovered_demand: int
    backlog_history: list[int]


class ScenarioComparisonResponse(BaseModel):
    department_id: str
    strategy: str
    simulation_weeks: int
    assumed_weekly_demand: int
    assumed_recovered_demand: int
    intervention_within_budget: bool
    scenarios: list[ScenarioResult]
    assumptions: list[str]
    synthetic: bool = True