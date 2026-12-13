from datetime import datetime, timezone
from math import ceil
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.findings import resolve_validated_finding
from app.models.department import Department

from .models import Simulation
from .service import calculate_capacity, compare_scenarios

FIXTURE_SIMULATION_IDS = frozenset({"S001", "S002", "S003", "S004", "S005", "S006"})


def save_simulation(
    db: Session,
    finding_id: str,
    department_id: str,
    strategy: str,
    validated_finding: dict,
    operationally_verified: bool = False,
    scenario: str = "increase_capacity_only",
    weekly_demand: int = 0,
    recovered_demand: int = 0,
    weeks: int = 4
):

    # Validate the finding supplied by the demand module.

    if validated_finding.get("finding_id") != finding_id:
        raise ValueError("Finding does not exist or does not match")

    if validated_finding.get("department_id") != department_id:
        raise ValueError("Finding and department do not match")

    # Verify that the department exists.

    department = db.get(
        Department,
        department_id
    )

    if department is None:
        raise ValueError("Department not found")

    # Calculate intervention results.

    result = calculate_capacity(
        department_id,
        strategy
    )

    comparison = compare_scenarios(department_id, strategy, weekly_demand, recovered_demand, weeks)
    selected = next((row for row in comparison["scenarios"] if row["scenario"] == scenario), None)
    if selected is None:
        raise ValueError("Invalid scenario")
    capacity_change = scenario in {"increase_capacity_only", "combined"}
    from math import ceil
    result = {**result,
        "projected_weekly_capacity": selected["weekly_capacity"],
        "projected_wait_days": ceil(selected["initial_backlog"] / selected["weekly_capacity"] * 7) if selected["weekly_capacity"] else None,
        "weekly_cost_inr": result["weekly_cost_inr"] if capacity_change else 0,
        "within_budget": result["within_budget"] if capacity_change else True,
        "scenario": scenario,
        "selected_scenario": selected,
        "comparison": comparison,
        "operationally_verified": operationally_verified,
    }
    if not capacity_change:
        result["additional_slots"] = 0
        result["recoverable_hours"] = 0
    # Recovery-only costs are unknown, not assumed to be zero overall.
    if scenario in {"recover_demand_only", "combined"}:
        result["recovery_cost_unknown"] = True

    # Proposed cost classification based on budget usage.

    cost = result["weekly_cost_inr"]
    budget = result["budget_inr"]

    if cost == 0:
        estimated_cost = "low"

    elif budget > 0 and cost <= budget * 0.5:
        estimated_cost = "low"

    elif cost <= budget:
        estimated_cost = "medium"

    else:
        estimated_cost = "high"

    # Budget compliance alone does not prove feasibility.

    feasible = (
        result["within_budget"]
        and operationally_verified
        and not result.get("recovery_cost_unknown", False)
    )

    assumptions = comparison["assumptions"] + [
        "Cost covers the modeled capacity intervention only; recovery costs are not available.",
        "Saving a scenario is not operational approval.",
        "Feasibility requires budget compliance and operational verification.",
        "Cost classification uses proposed budget-relative thresholds."
    ]

    simulation = Simulation(

        simulation_id=f"S-{uuid4().hex[:12]}",

        finding_id=finding_id,

        department_id=department_id,

        strategy=strategy,

        projected_weekly_capacity=result[
            "projected_weekly_capacity"
        ],

        projected_wait_days=result[
            "projected_wait_days"
        ],

        estimated_cost=estimated_cost,

        feasible=feasible,

        assumptions=assumptions,

        inputs={
            "finding_id": finding_id,
            "department_id": department_id,
            "strategy": strategy,
            "operationally_verified": operationally_verified,
            "scenario": scenario,
            "weekly_demand": weekly_demand,
            "recovered_demand": recovered_demand,
            "weeks": weeks,
            "is_fixture": False,
        },

        outputs=result,

        synthetic=True
    )

    try:

        db.add(simulation)

        db.commit()

        db.refresh(simulation)

    except Exception:

        db.rollback()

        raise

    return simulation


def get_simulation(
    db: Session,
    simulation_id: str
):

    return db.get(
        Simulation,
        simulation_id
    )


def verify_simulation_operationally(
    db: Session,
    simulation_id: str,
    confirm_prerequisites: bool,
    confirm_assumptions: bool,
    verification_notes: str,
    reviewer_id: str,
    reviewer_name: str,
    reviewer_role: str,
    university_id: str,
    expected_strategy: str | None = None,
    expected_scenario: str | None = None,
    expected_weekly_capacity: int | None = None,
    expected_projected_backlog: int | None = None,
) -> Simulation:
    """Explicit human-in-the-loop operational verification for persisted simulations."""
    simulation = db.get(Simulation, simulation_id)
    if simulation is None:
        raise HTTPException(
            status_code=404,
            detail=f"Simulation '{simulation_id}' not found.",
        )

    inputs = dict(simulation.inputs or {})
    outputs = dict(simulation.outputs or {})
    if simulation.simulation_id in FIXTURE_SIMULATION_IDS or inputs.get("is_fixture") or inputs.get("scenario_fixture"):
        raise HTTPException(
            status_code=400,
            detail=(
                f"Simulation '{simulation_id}' is an isolated demonstration fixture "
                "and cannot enter the live operational approval pipeline."
            ),
        )

    # 1. Re-validate finding and department alignment against canonical seed data.
    resolve_validated_finding(
        finding_id=simulation.finding_id,
        department_id=simulation.department_id,
    )

    # 2. Verify persisted inputs deterministically match displayed projections.
    scenario = inputs.get("scenario") or outputs.get("scenario")
    weekly_demand = inputs.get("weekly_demand")
    recovered_demand = inputs.get("recovered_demand")
    weeks = inputs.get("weeks")

    if not scenario or weekly_demand is None or recovered_demand is None or weeks is None:
        raise HTTPException(
            status_code=400,
            detail="Simulation is missing required persisted input parameters and cannot be verified.",
        )

    cap = calculate_capacity(simulation.department_id, simulation.strategy)
    comparison = compare_scenarios(
        simulation.department_id,
        simulation.strategy,
        int(weekly_demand),
        int(recovered_demand),
        int(weeks),
    )
    selected = next((row for row in comparison["scenarios"] if row["scenario"] == scenario), None)
    if selected is None:
        raise HTTPException(status_code=400, detail=f"Unsupported simulation scenario '{scenario}'.")

    expected_cap = selected["weekly_capacity"]
    expected_wait = ceil(selected["initial_backlog"] / expected_cap * 7) if expected_cap else None
    stored_backlog = (outputs.get("selected_scenario") or {}).get("projected_backlog")
    if (
        simulation.projected_weekly_capacity != expected_cap
        or simulation.projected_wait_days != expected_wait
        or stored_backlog != selected["projected_backlog"]
    ):
        raise HTTPException(
            status_code=409,
            detail="Persisted simulation projections do not match deterministic model outputs from inputs.",
        )

    if expected_strategy is not None and expected_strategy != simulation.strategy:
        raise HTTPException(status_code=409, detail="Strategy mismatch with persisted simulation.")
    if expected_scenario is not None and expected_scenario != scenario:
        raise HTTPException(status_code=409, detail="Scenario mismatch with persisted simulation.")
    if expected_weekly_capacity is not None and expected_weekly_capacity != simulation.projected_weekly_capacity:
        raise HTTPException(status_code=409, detail="Projected weekly capacity mismatch with persisted simulation.")
    if expected_projected_backlog is not None and expected_projected_backlog != stored_backlog:
        raise HTTPException(status_code=409, detail="Projected backlog mismatch with persisted simulation.")

    # 3. Ensure non-actionable, uncosted, or over-budget scenarios cannot become feasible.
    if scenario == "do_nothing":
        raise HTTPException(
            status_code=400,
            detail="'do_nothing' represents baseline inaction and cannot be verified as an approved intervention.",
        )

    recovery_cost_unknown = scenario in {"recover_demand_only", "combined"} or bool(
        outputs.get("recovery_cost_unknown")
    )
    if recovery_cost_unknown:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Scenario '{scenario}' includes recovered demand whose operational cost is unknown. "
                "Unknown costs cannot be verified within budget; select 'increase_capacity_only' for capacity-budgeted approval."
            ),
        )

    if not cap["within_budget"]:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Intervention exceeds approved departmental weekly budget "
                f"({cap['weekly_cost_inr']} > {cap['budget_inr']} INR); operational verification cannot make an over-budget intervention feasible."
            ),
        )

    # 4. Require documented assumptions and explicit leadership review confirmation.
    if not simulation.assumptions:
        raise HTTPException(
            status_code=400,
            detail="Simulation lacks documented assumptions required for operational review.",
        )
    if not confirm_prerequisites or not confirm_assumptions:
        raise HTTPException(
            status_code=400,
            detail="Both operational prerequisites and documented assumptions must be explicitly confirmed.",
        )

    reviewed_at = datetime.now(timezone.utc).isoformat()
    review_record = {
        "verified": True,
        "reviewed_by": reviewer_id,
        "reviewer_name": reviewer_name,
        "reviewer_role": reviewer_role,
        "university_id": university_id,
        "reviewed_at": reviewed_at,
        "verification_notes": verification_notes.strip(),
        "budget_within_cap": True,
        "recovery_cost_unknown": False,
        "checks_passed": [
            "finding_and_department_validated",
            "inputs_match_deterministic_projections",
            "within_departmental_budget",
            "documented_assumptions_confirmed",
            "operational_prerequisites_confirmed",
        ],
    }

    inputs["operationally_verified"] = True
    inputs["operational_review"] = review_record
    outputs["operationally_verified"] = True
    outputs["operational_review"] = review_record
    outputs["within_budget"] = True
    outputs["recovery_cost_unknown"] = False

    simulation.inputs = inputs
    simulation.outputs = outputs
    simulation.feasible = True

    try:
        db.add(simulation)
        db.commit()
        db.refresh(simulation)
    except Exception:
        db.rollback()
        raise

    return simulation


def simulation_to_response(
    simulation: Simulation
):
    inputs = simulation.inputs or {}
    outputs = simulation.outputs or {}
    return {
        "simulation_id": simulation.simulation_id,
        "finding_id": simulation.finding_id,
        "department_id": simulation.department_id,
        "strategy": simulation.strategy,
        "projected_weekly_capacity":
            simulation.projected_weekly_capacity,
        "projected_wait_days":
            simulation.projected_wait_days,
        "estimated_cost": simulation.estimated_cost,
        "feasible": simulation.feasible,
        "assumptions": simulation.assumptions,
        "scenario": outputs.get("scenario") or inputs.get("scenario"),
        "projected_backlog": (outputs.get("selected_scenario") or {}).get("projected_backlog"),
        "operationally_verified": bool(inputs.get("operationally_verified", False)),
        "within_budget": outputs.get("within_budget"),
        "recovery_cost_unknown": bool(outputs.get("recovery_cost_unknown", False)),
        "operational_review": inputs.get("operational_review"),
        "is_fixture": bool(
            simulation.simulation_id in FIXTURE_SIMULATION_IDS
            or inputs.get("is_fixture")
            or inputs.get("scenario_fixture")
        ),
        "synthetic": simulation.synthetic,
    }