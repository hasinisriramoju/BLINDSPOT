from uuid import uuid4

from sqlalchemy.orm import Session

from app.models.department import Department

from .models import Simulation
from .service import calculate_capacity


def save_simulation(
    db: Session,
    finding_id: str,
    department_id: str,
    strategy: str,
    validated_finding: dict,
    operationally_verified: bool = False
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
    )

    assumptions = result["assumptions"] + [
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
            "operationally_verified": operationally_verified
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
        "synthetic": simulation.synthetic
    }