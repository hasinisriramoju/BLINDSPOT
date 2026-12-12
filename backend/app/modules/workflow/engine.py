from datetime import date, timedelta
import json
import os
import random
import urllib.request
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.workflow import (
    InstitutionalTask,
    RecoveryOutcome,
)

STRATEGY_TITLES: dict[str, str] = {
    "redistribute_workload": "Redistribute counselling administrative workload",
    "extend_hours": "Extend peak-window counselling appointment hours",
    "triage_automation": "Deploy structured intake triage to reduce admin overhead",
    "temporary_staffing": "Onboard temporary clinical counselling capacity",
}


def calculate_verification_status(
    outcome: RecoveryOutcome,
    task_status: str | None,
) -> str:
    """
    Calculate recovery verification status strictly from observed measurements and task completion.
    Never trusts fixture expected labels.
    """
    if task_status != "completed":
        return "pending"

    if outcome.after_wait_days is None or outcome.after_abandoned_attempts is None:
        return "pending"

    if outcome.before_wait_days is None or outcome.before_abandoned_attempts is None:
        return "pending"

    if (
        outcome.before_booking_attempts
        and outcome.after_booking_attempts
        and outcome.before_booking_attempts > 0
        and outcome.after_booking_attempts > 0
    ):
        before_abandon_rate = outcome.before_abandoned_attempts / outcome.before_booking_attempts
        after_abandon_rate = outcome.after_abandoned_attempts / outcome.after_booking_attempts
    else:
        before_abandon_rate = float(outcome.before_abandoned_attempts)
        after_abandon_rate = float(outcome.after_abandoned_attempts)

    wait_delta = outcome.after_wait_days - outcome.before_wait_days
    abandon_delta = after_abandon_rate - before_abandon_rate

    if wait_delta < 0 and abandon_delta < 0:
        return "improved"
    if wait_delta == 0 and abs(abandon_delta) < 1e-6:
        return "no_improvement"
    if wait_delta > 0 and abandon_delta > 0:
        return "worsened"
    return "review_required"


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