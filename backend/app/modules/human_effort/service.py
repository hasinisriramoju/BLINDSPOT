import json
from pathlib import Path
from collections import defaultdict
from math import floor


DATA_DIR = Path(__file__).resolve().parents[4] / "data" / "seed"


def load_data(filename):
    with (DATA_DIR / filename).open(
        "r", encoding="utf-8"
    ) as file:
        return json.load(file)


def get_capacity_records():

    records = load_data("service_capacity.json")

    latest = {}

    for record in records:

        department_id = record["department_id"]

        if (
            department_id not in latest
            or record["week_start"]
            > latest[department_id]["week_start"]
        ):
            latest[department_id] = record

    return [
        latest[key] for key in sorted(latest)
    ]


def get_department_capacity():

    records = get_capacity_records()

    return [
        {
            "department_id": record["department_id"],
            "weekly_capacity": record["weekly_capacity"],
            "productive_hours": record["productive_hours"],
            "administrative_hours": record["administrative_hours"],
            "current_wait_days": record["current_wait_days"],
            "synthetic": True
        }
        for record in records
    ]


def get_workload_records(department_id):

    records = load_data("staff_workload.json")

    return [
        record for record in records
        if record["department_id"] == department_id
    ]


def calculate_workload_trend(department_id):

    records = get_workload_records(department_id)

    if not records:
        raise ValueError("Department workload not found")

    weekly = defaultdict(
        lambda: {
            "scheduled_hours": 0,
            "productive_hours": 0,
            "administrative_hours": 0,
            "other_hours": 0,
            "unavailable_hours": 0
        }
    )

    for record in records:

        week = record["week_start"]

        for field in weekly[week]:

            weekly[week][field] += record[field]

    return [
        {
            "week_start": week,
            **weekly[week]
        }
        for week in sorted(weekly)
    ]


def calculate_recovery_potential(
    department_id,
    capacity_record
):

    options = load_data("intervention_options.json")

    department_options = [
        option for option in options
        if option["department_id"] == department_id
    ]

    if not department_options:
        return {
            "recoverable_hours": None,
            "potential_additional_slots": None
        }

    recoverable_hours = min(
        max(
            option["max_recoverable_admin_hours"]
            for option in department_options
        ),
        capacity_record["administrative_hours"]
    )

    duration = capacity_record["appointment_minutes"]

    additional_slots = (
        floor(recoverable_hours * 60 / duration)
        if duration and duration > 0
        else None
    )

    return {
        "recoverable_hours": recoverable_hours,
        "potential_additional_slots": additional_slots
    }


def get_department_effort(department_id):

    records = get_capacity_records()

    capacity = next(
        (
            record for record in records
            if record["department_id"] == department_id
        ),
        None
    )

    if capacity is None:
        raise ValueError("Department not found")

    trend = calculate_workload_trend(department_id)

    latest = trend[-1]

    scheduled = latest["scheduled_hours"]
    productive = latest["productive_hours"]
    administrative = latest["administrative_hours"]

    productive_percentage = (
        round(productive / scheduled * 100, 2)
        if scheduled > 0
        else None
    )

    administrative_percentage = (
        round(administrative / scheduled * 100, 2)
        if scheduled > 0
        else None
    )

    recovery = calculate_recovery_potential(
        department_id,
        capacity
    )

    return {
        "department_id": department_id,
        "week_start": latest["week_start"],

        "scheduled_hours": scheduled,
        "productive_hours": productive,
        "administrative_hours": administrative,
        "other_hours": latest["other_hours"],
        "unavailable_hours": latest["unavailable_hours"],

        "productive_percentage": productive_percentage,
        "administrative_percentage": administrative_percentage,

        "weekly_capacity": capacity["weekly_capacity"],
        "current_wait_days": capacity["current_wait_days"],
        "backlog_requests": capacity["backlog_requests"],
        "appointment_minutes": capacity["appointment_minutes"],

        **recovery,

        "workload_trend": trend,

        "handoff_count": None,
        "duplicate_task_count": None,
        "handoff_delay_hours": None,

        "assumptions": [
            "Workload statistics represent the latest complete week.",
            "Administrative hours are not automatically wasted hours.",
            "Recoverable hours represent intervention potential.",
            "Additional slots assume recovered hours can be used for appointments.",
            "Departmental handoff and duplicate-task records are unavailable."
        ],

        "synthetic": True
    }


def get_all_department_effort():

    capacities = get_capacity_records()

    return [
        get_department_effort(
            record["department_id"]
        )
        for record in capacities
    ]