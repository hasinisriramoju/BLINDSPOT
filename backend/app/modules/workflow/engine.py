from datetime import date, datetime, timedelta, timezone
import json
import os
import random
import urllib.request
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.findings import resolve_validated_finding, verify_outcome_baseline
from app.models.workflow import InstitutionalTask, Intervention, RecoveryOutcome
from app.modules.simulator.models import Simulation


def utc_now() -> datetime:
    """Centralized UTC timestamp provider (supports deterministic test clocks)."""
    return datetime.now(timezone.utc)

STRATEGY_TITLES: dict[str, str] = {
    "redistribute_workload": "Redistribute counselling administrative workload",
    "hire_additional_staff": "Onboard additional counselling staff capacity",
    "reduce_paperwork": "Streamline intake paperwork to release clinical hours",
    "extend_hours": "Extend peak-window counselling appointment hours",
    "triage_automation": "Deploy structured intake triage to reduce admin overhead",
    "temporary_staffing": "Onboard temporary clinical counselling capacity",
}

FIXTURE_SIMULATION_IDS = {"S001", "S002", "S003", "S004", "S005", "S006"}
UNAPPROVABLE_SCENARIOS = {"do_nothing", "recover_demand_only", "combined"}


def parse_iso_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def get_period_days(start_str: str | None, end_str: str | None) -> int | None:
    start_d = parse_iso_date(start_str)
    end_d = parse_iso_date(end_str)
    if not start_d or not end_d or end_d < start_d:
        return None
    return (end_d - start_d).days + 1


def are_reporting_periods_comparable(outcome: RecoveryOutcome) -> tuple[bool, str]:
    """
    Verify that before and after reporting windows are valid, non-overlapping,
    and equal in duration (e.g., 30 days vs 30 days).
    """
    before_days = get_period_days(outcome.before_period_start, outcome.before_period_end)
    after_days = get_period_days(outcome.after_period_start, outcome.after_period_end)

    if before_days is None or after_days is None:
        return False, "Missing or invalid reporting period dates"

    if before_days != after_days:
        return False, f"Unequal reporting windows ({before_days}d before vs {after_days}d after)"

    before_end = parse_iso_date(outcome.before_period_end)
    after_start = parse_iso_date(outcome.after_period_start)
    if before_end and after_start and after_start <= before_end:
        return False, "Post-intervention period overlaps baseline window"

    return True, f"Comparable {before_days}-day windows"


def is_fixture_simulation(sim: Simulation) -> bool:
    inputs = sim.inputs or {}
    return bool(
        sim.simulation_id in FIXTURE_SIMULATION_IDS
        or inputs.get("is_fixture")
        or inputs.get("scenario_fixture")
    )


def validate_simulation_for_approval(sim: Simulation) -> None:
    """
    Ensure infeasible, unverified, unsupported, or isolated fixture simulations
    cannot be approved in live institutional workflows.
    """
    if is_fixture_simulation(sim):
        raise ValueError(
            f"Simulation '{sim.simulation_id}' belongs to an isolated demonstration fixture "
            "(CASE01-CASE04 / S001-S006) and cannot enter the live approval pipeline."
        )

    resolve_validated_finding(sim.finding_id, department_id=sim.department_id)

    inputs = sim.inputs or {}
    outputs = sim.outputs or {}
    scenario = inputs.get("scenario") or outputs.get("scenario")

    if scenario in UNAPPROVABLE_SCENARIOS:
        raise ValueError(
            f"Scenario '{scenario}' is not eligible for institutional approval."
        )

    if outputs.get("recovery_cost_unknown"):
        raise ValueError(
            f"Simulation '{sim.simulation_id}' has unknown demand-recovery costs and cannot be approved."
        )

    if outputs.get("within_budget") is False:
        raise ValueError(
            f"Simulation '{sim.simulation_id}' exceeds approved departmental budget and cannot be approved."
        )

    if not inputs.get("operationally_verified", False):
        raise ValueError(
            f"Simulation '{sim.simulation_id}' has not passed explicit operational verification and cannot be approved."
        )

    if not sim.feasible:
        raise ValueError(
            f"Simulation '{sim.simulation_id}' is marked infeasible and cannot be approved."
        )
    if (
        sim.projected_weekly_capacity is None
        or sim.projected_weekly_capacity <= 0
        or sim.projected_wait_days is None
        or sim.projected_wait_days < 0
    ):
        raise ValueError(
            f"Simulation '{sim.simulation_id}' has incomplete or unverified projections."
        )


def resolve_implementation_date(
    intervention: Intervention | None,
    task: InstitutionalTask | None,
) -> date | None:
    """Return the documented implementation date once the task is completed."""
    if task is None or task.status != "completed":
        return None
    dates: list[date] = []
    if intervention is not None and intervention.approved_at is not None:
        dates.append(intervention.approved_at.date())
    if task.updated_at is not None:
        dates.append(task.updated_at.date())
    return max(dates) if dates else None


def calculate_verification_status(
    outcome: RecoveryOutcome,
    task_status: str | None,
    reference_date: date | None = None,
    intervention: Intervention | None = None,
    task: InstitutionalTask | None = None,
) -> str:
    """
    Calculate recovery verification status strictly from completed tasks,
    evidence-matched baselines, chronological implementation boundaries,
    completed observation windows, and valid booking-attempt denominators.
    """
    if task_status != "completed":
        return "pending"

    if (
        outcome.before_wait_days is None
        or outcome.before_abandoned_attempts is None
        or outcome.after_wait_days is None
        or outcome.after_abandoned_attempts is None
    ):
        return "pending"

    if min(
        outcome.before_wait_days,
        outcome.before_abandoned_attempts,
        outcome.after_wait_days,
        outcome.after_abandoned_attempts,
    ) < 0:
        return "review_required"

    if (
        outcome.before_booking_attempts is None
        or outcome.after_booking_attempts is None
        or outcome.before_booking_attempts <= 0
        or outcome.after_booking_attempts <= 0
    ):
        return "review_required"

    if (
        outcome.before_abandoned_attempts > outcome.before_booking_attempts
        or outcome.after_abandoned_attempts > outcome.after_booking_attempts
    ):
        return "review_required"

    comparable, _ = are_reporting_periods_comparable(outcome)
    if not comparable:
        return "review_required"

    # Non-fixture live outcomes must obey baseline integrity, post-implementation start, and completed observation windows.
    if not outcome.scenario_id:
        baseline_ok, _ = verify_outcome_baseline(
            department_id=outcome.department_id,
            before_wait_days=outcome.before_wait_days,
            before_abandoned_attempts=outcome.before_abandoned_attempts,
            before_booking_attempts=outcome.before_booking_attempts,
            before_period_start=outcome.before_period_start,
            before_period_end=outcome.before_period_end,
        )
        if not baseline_ok:
            return "review_required"

        impl_date = resolve_implementation_date(intervention, task)
        after_start = parse_iso_date(outcome.after_period_start)
        if impl_date is not None and after_start is not None and after_start <= impl_date:
            return "review_required"

        after_end = parse_iso_date(outcome.after_period_end)
        today = reference_date or utc_now().date()
        if after_end is None or after_end > today:
            return "review_required"

    before_abandon_rate = outcome.before_abandoned_attempts / outcome.before_booking_attempts
    after_abandon_rate = outcome.after_abandoned_attempts / outcome.after_booking_attempts

    wait_delta = outcome.after_wait_days - outcome.before_wait_days
    abandon_delta = after_abandon_rate - before_abandon_rate

    if wait_delta < 0 and abandon_delta < 0:
        return "improved"
    if wait_delta == 0 and abs(abandon_delta) < 1e-6:
        return "no_improvement"
    if wait_delta > 0 and abandon_delta > 0:
        return "worsened"
    return "review_required"


def get_servicenow_integration_status() -> dict[str, object]:
    """Return safe, non-secret status metadata describing ServiceNow configuration."""
    instance_url = os.getenv("SERVICENOW_INSTANCE_URL", "").strip()
    username = os.getenv("SERVICENOW_USERNAME", "").strip()
    password = os.getenv("SERVICENOW_PASSWORD", "").strip()
    configured = bool(instance_url and username and password)
    return {
        "integration_mode": "SERVICENOW_LIVE" if configured else "MOCK_SERVICENOW",
        "servicenow_configured": configured,
        "credentials_exposed": False,
        "live_verified": False,
        "status_note": (
            "ServiceNow REST credentials are configured server-side; live connectivity is only attempted during explicit approval dispatch."
            if configured
            else "Running in MOCK_SERVICENOW fallback mode because ServiceNow credentials are not configured."
        ),
    }


def dispatch_institutional_ticket(
    title: str,
    department_id: str,
    finding_id: str,
    simulation_id: str,
) -> tuple[str, str]:
    """
    Optional ServiceNow developer-instance REST integration when SERVICENOW_INSTANCE_URL
    is configured; falls back cleanly to a clearly labelled MOCK_SERVICENOW task number.
    """
    instance_url = os.getenv("SERVICENOW_INSTANCE_URL", "").strip().rstrip("/")
    username = os.getenv("SERVICENOW_USERNAME", "").strip()
    password = os.getenv("SERVICENOW_PASSWORD", "").strip()

    if instance_url and username and password:
        try:
            body = json.dumps(
                {
                    "short_description": f"[BLINDSPOT {department_id}] {title}",
                    "description": (
                        f"Institutional wellbeing intervention approved. "
                        f"Finding: {finding_id} | Simulation: {simulation_id}"
                    ),
                }
            ).encode("utf-8")
            password_mgr = urllib.request.HTTPPasswordMgrWithDefaultRealm()
            password_mgr.add_password(None, instance_url, username, password)
            opener = urllib.request.build_opener(
                urllib.request.HTTPBasicAuthHandler(password_mgr)
            )
            req = urllib.request.Request(
                f"{instance_url}/api/now/table/task",
                data=body,
                headers={"Accept": "application/json", "Content-Type": "application/json"},
                method="POST",
            )
            with opener.open(req, timeout=4.0) as resp:
                if resp.status in (200, 201):
                    data = json.loads(resp.read().decode("utf-8"))
                    number = data.get("result", {}).get("number")
                    if number:
                        return str(number), "SERVICENOW_LIVE"
        except Exception:
            pass

    mock_num = f"MOCK-SN-{random.randint(1000, 9999)}"
    return mock_num, "MOCK_SERVICENOW"


def next_sequence_id(db: Session, model, column_name: str, prefix: str) -> str:
    existing = db.scalars(select(getattr(model, column_name))).all()
    max_num = 0
    for item in existing:
        if isinstance(item, str) and item.startswith(prefix):
            suffix = item[len(prefix) :]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"{prefix}{max_num + 1:03d}"


def build_default_due_date(days_ahead: int = 7) -> str:
    return (date.today() + timedelta(days=days_ahead)).isoformat()