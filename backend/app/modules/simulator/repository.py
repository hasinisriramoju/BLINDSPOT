from uuid import uuid4

from sqlalchemy.orm import Session

from app.models.department import Department

from .models import Simulation
from .service import calculate_capacity, compare_scenarios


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

        simulation_id=f"S-{uuid4().hex}",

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
            "weeks": weeks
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


def simulation_to_response(
    simulation: Simulation
):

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
        "scenario": (simulation.outputs or {}).get("scenario"),
        "projected_backlog": (simulation.outputs or {}).get("selected_scenario", {}).get("projected_backlog"),
        "operationally_verified": (simulation.inputs or {}).get("operationally_verified", False),
        "synthetic": simulation.synthetic
    }