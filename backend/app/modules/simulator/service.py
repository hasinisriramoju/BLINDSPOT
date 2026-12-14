import json
from pathlib import Path
from math import ceil, floor


DATA_DIR = Path(__file__).resolve().parents[4] / "data" / "seed"


def load_data(filename):
    path = DATA_DIR / filename

    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def get_department_capacity(department_id):
    records = load_data("service_capacity.json")

    department_records = [
        record for record in records
        if record["department_id"] == department_id
    ]

    if not department_records:
        raise ValueError("Department capacity not found")

    return max(
        department_records,
        key=lambda record: record["week_start"]
    )


def get_intervention_option(department_id, strategy):
    options = load_data("intervention_options.json")

    for option in options:
        if (
            option["department_id"] == department_id
            and option["strategy"] == strategy
        ):
            return option

    raise ValueError("Intervention strategy not found")


def calculate_capacity(department_id, strategy):
    capacity = get_department_capacity(department_id)

    option = get_intervention_option(
        department_id,
        strategy
    )

    recoverable_hours = min(
        option["recover_admin_hours"],
        option["max_recoverable_admin_hours"],
        capacity["administrative_hours"]
    )

    additional_hours = (
        recoverable_hours
        + option["extra_staff_hours"]
    )

    additional_slots = floor(
        additional_hours * 60
        / capacity["appointment_minutes"]
    )

    projected_capacity = (
        capacity["weekly_capacity"]
        + additional_slots
    )

    backlog = capacity["backlog_requests"]

    projected_wait_days = (
        ceil(backlog / projected_capacity * 7)
        if projected_capacity > 0
        else None
    )

    within_budget = (
        option["weekly_cost_inr"]
        <= option["budget_inr"]
    )

    return {
        "department_id": department_id,
        "strategy": strategy,
        "current_weekly_capacity": capacity["weekly_capacity"],
        "projected_weekly_capacity": projected_capacity,
        "additional_slots": additional_slots,
        "recoverable_hours": recoverable_hours,
        "current_backlog": backlog,
        "current_wait_days": capacity["current_wait_days"],
        "projected_wait_days": projected_wait_days,
        "weekly_cost_inr": option["weekly_cost_inr"],
        "budget_inr": option["budget_inr"],
        "within_budget": within_budget,
        "assumptions": [
            "Recovered hours are assumed to be usable for appointments.",
            "Appointment duration remains unchanged.",
            "Projected wait is a backlog clearance proxy, not a validated forecast.",
            "Operational feasibility requires staff and management approval."
        ],
        "synthetic": True
    }


def project_backlog(
    current_backlog,
    weekly_demand,
    weekly_capacity,
    recovered_demand,
    weeks
):
    if min(
        current_backlog,
        weekly_demand,
        weekly_capacity,
        recovered_demand
    ) < 0 or weeks < 1:
        raise ValueError("Invalid simulation inputs")

    backlog = current_backlog
    history = [backlog]

    for week in range(weeks):

        additional_demand = (
            recovered_demand // weeks
        )

        if week < recovered_demand % weeks:
            additional_demand += 1

        backlog = max(
            0,
            backlog
            + weekly_demand
            + additional_demand
            - weekly_capacity
        )

        history.append(backlog)

    return {
        "initial_backlog": current_backlog,
        "projected_backlog": backlog,
        "weekly_capacity": weekly_capacity,
        "recovered_demand": recovered_demand,
        "backlog_history": history
    }


def compare_scenarios(
    department_id,
    strategy,
    weekly_demand,
    recovered_demand,
    weeks=4
):
    baseline = get_department_capacity(department_id)

    intervention = calculate_capacity(
        department_id,
        strategy
    )

    backlog = baseline["backlog_requests"]

    current_capacity = baseline["weekly_capacity"]

    improved_capacity = intervention[
        "projected_weekly_capacity"
    ]

    scenarios = [
        ("do_nothing", current_capacity, 0),
        ("recover_demand_only", current_capacity, recovered_demand),
        ("increase_capacity_only", improved_capacity, 0),
        ("combined", improved_capacity, recovered_demand)
    ]

    results = []

    for name, capacity, recovery in scenarios:

        result = project_backlog(
            current_backlog=backlog,
            weekly_demand=weekly_demand,
            weekly_capacity=capacity,
            recovered_demand=recovery,
            weeks=weeks
        )

        result["scenario"] = name

        results.append(result)

    return {
        "department_id": department_id,
        "strategy": strategy,
        "simulation_weeks": weeks,
        "assumed_weekly_demand": weekly_demand,
        "assumed_recovered_demand": recovered_demand,
        "intervention_within_budget": intervention["within_budget"],
        "scenarios": results,
        "assumptions": intervention["assumptions"] + [
            "Weekly incoming appointment demand is a scenario assumption.",
            "Recovered demand is not a verified unique student count.",
            "Recovered demand is distributed across the simulation period."
        ],
        "synthetic": True
    }