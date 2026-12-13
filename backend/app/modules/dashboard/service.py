"""Dashboard aggregation service (Module 01).

Consumes shared SQLite tables and read-only shared synthetic seed inputs
(`data/seed/*.json`), never auto-loading `data/seed/fixtures/`.
Separates DB queries, deterministic analytics, and schema assembly.
"""

from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.models.department import Department
from app.models.referral import Referral
from app.models.university import University
from app.modules.dashboard.analytics import (
    calculate_capacity_pressure,
    calculate_first_appointment_wait,
    calculate_referral_growth,
    count_deduplicated_waiting_list,
    rank_priority_findings,
)
from app.modules.dashboard.schemas import (
    ActionSummariesSchema,
    DashboardResponseSchema,
    DemandSummarySchema,
    DepartmentSummarySchema,
    EffortSummarySchema,
    EvidenceDetailSchema,
    FindingInvestigationDetail,
    FindingSchema,
    MetricSchema,
    ModuleAvailabilitySchema,
    OfficialScenario,
    OutcomeSummariesSchema,
    PrimaryMetricsSchema,
    ReportingPeriod,
    UniversityInfo,
    WeeklyDemandPointSchema,
)

logger = get_logger("blindspot.dashboard")

ROOT_DIR = Path(__file__).resolve().parents[4]
SEED_DIR = ROOT_DIR / "data" / "seed"

DEFAULT_START = "2026-11-10"
DEFAULT_END = "2026-12-09"
SMALL_COHORT_THRESHOLD = 10


def _load_json(filename: str) -> Any:
    path = SEED_DIR / filename
    with open(path, encoding="utf-8") as file:
        return json.load(file)


def _table_exists(db: Session, table_name: str) -> bool:
    bind = db.get_bind()
    return inspect(bind).has_table(table_name)


def _in_range(iso_date: str, start: date, end: date) -> bool:
    try:
        parsed = date.fromisoformat(iso_date)
    except ValueError:
        return False
    return start <= parsed <= end


def get_university_profile(db: Session, university_id: str) -> UniversityInfo:
    """Resolve authorized university metadata from DB or shared seed."""
    uni_data = _load_json("university.json")["university"]
    if _table_exists(db, "universities"):
        row = db.scalar(select(University).where(University.id == university_id))
        if row:
            return UniversityInfo(
                id=row.id,
                name=row.name,
                total_students=row.total_students,
                synthetic=row.synthetic,
            )
    if uni_data["id"] != university_id:
        raise HTTPException(status_code=403, detail="Unauthorized university scope.")
    return UniversityInfo(**uni_data)


def get_referral_growth(
    referrals_source: list[dict[str, Any]],
    target_dept: str,
    start_dt: date,
    end_dt: date,
    prev_start_dt: date,
    prev_end_dt: date,
) -> dict[str, Any]:
    """Compute comparable period referral totals and growth percentage."""
    dept_referrals = [r for r in referrals_source if r["department_id"] == target_dept]
    current_refs = [r for r in dept_referrals if _in_range(r["date"], start_dt, end_dt)]
    prev_refs = [
        r for r in dept_referrals if _in_range(r["date"], prev_start_dt, prev_end_dt)
    ]
    growth_pct, note = calculate_referral_growth(len(current_refs), len(prev_refs))
    return {
        "current_refs": current_refs,
        "current_count": len(current_refs),
        "previous_count": len(prev_refs),
        "growth_percent": growth_pct,
        "note": note,
    }


def get_first_appointment_wait(
    bookings_raw: list[dict[str, Any]],
    target_dept: str,
    start_dt: date,
    end_dt: date,
) -> dict[str, Any]:
    """Filter department bookings in window and compute median completed first wait."""
    dept_bookings = [
        b
        for b in bookings_raw
        if b["department_id"] == target_dept and _in_range(b["date"], start_dt, end_dt)
    ]
    wait_stats = calculate_first_appointment_wait(dept_bookings)
    abandoned_count = sum(1 for b in dept_bookings if b["status"] == "abandoned")
    pending_count = count_deduplicated_waiting_list(dept_bookings)
    return {
        "dept_bookings": dept_bookings,
        "median_days": int(round(wait_stats["median_days"]))
        if wait_stats["median_days"] is not None
        else None,
        "sample_size": wait_stats["sample_size"],
        "invalid_negative_count": wait_stats["invalid_negative_count"],
        "abandoned_count": abandoned_count,
        "pending_count": pending_count,
    }


def get_active_waiting_list(
    dept_capacity_weeks: list[dict[str, Any]],
    pending_bookings_count: int,
) -> int | None:
    """Return active queue snapshot from capacity weeks when available."""
    if not dept_capacity_weeks:
        return None
    latest = dept_capacity_weeks[-1]
    if latest.get("backlog_requests") is not None:
        return int(latest["backlog_requests"])
    return pending_bookings_count


def get_weekly_capacity(
    capacity_raw: list[dict[str, Any]],
    target_dept: str,
    start_dt: date,
    end_dt: date,
) -> list[dict[str, Any]]:
    """Retrieve weekly capacity records overlapping the requested reporting window."""
    weeks = [
        c
        for c in capacity_raw
        if c["department_id"] == target_dept
        and date.fromisoformat(c["week_start"]) <= end_dt
        and (date.fromisoformat(c["week_start"]) + timedelta(days=6)) >= start_dt
    ]
    weeks.sort(key=lambda c: c["week_start"])
    return weeks


def get_weekly_trend(
    dept_capacity_weeks: list[dict[str, Any]],
    current_refs: list[dict[str, Any]],
    dept_bookings: list[dict[str, Any]],
) -> list[WeeklyDemandPointSchema]:
    """Assemble weekly demand-vs-capacity trend across complete 7-day windows."""
    trend: list[WeeklyDemandPointSchema] = []
    for idx, cap_week in enumerate(dept_capacity_weeks, start=1):
        w_start = date.fromisoformat(cap_week["week_start"])
        w_end = w_start + timedelta(days=6)
        w_refs = sum(1 for r in current_refs if _in_range(r["date"], w_start, w_end))
        w_bookings = [b for b in dept_bookings if _in_range(b["date"], w_start, w_end)]
        w_abandoned = sum(1 for b in w_bookings if b["status"] == "abandoned")
        w_cap = int(cap_week["weekly_capacity"])
        pressure = calculate_capacity_pressure(len(w_bookings), w_cap)
        trend.append(
            WeeklyDemandPointSchema(
                week_start=cap_week["week_start"],
                week_label=f"W{idx} ({w_start.strftime('%b %d')})",
                incoming_referrals=w_refs,
                booking_attempts=len(w_bookings),
                abandoned_attempts=w_abandoned,
                weekly_capacity=w_cap,
                capacity_shortage=int(pressure["shortage"] or 0),
                synthetic=True,
            )
        )
    return trend


def get_department_summary(
    departments: list[dict[str, str]],
    capacity_raw: list[dict[str, Any]],
    referrals_source: list[dict[str, Any]],
    surveys_raw: list[dict[str, Any]],
    start_dt: date,
    end_dt: date,
) -> list[DepartmentSummarySchema]:
    """Build neutral 12-department overview with small-cohort suppression (n < 10)."""
    survey_by_dept = {s["department_id"]: s for s in surveys_raw}
    summaries: list[DepartmentSummarySchema] = []

    for dept in departments:
        d_id = dept["id"]
        d_caps = [c for c in capacity_raw if c["department_id"] == d_id]
        d_cap_latest = d_caps[-1] if d_caps else None
        d_refs_count = sum(
            1
            for r in referrals_source
            if r["department_id"] == d_id and _in_range(r["date"], start_dt, end_dt)
        )
        d_survey = survey_by_dept.get(d_id)
        d_resp = int(d_survey["responses"]) if d_survey else None
        d_inv = int(d_survey["invited"]) if d_survey else None
        d_unmet = int(d_survey["reported_unmet_need"]) if d_survey else None
        d_rate = (
            round(d_resp / d_inv * 100, 1)
            if d_resp is not None and d_inv and d_inv > 0
            else None
        )
        small_unmet = d_unmet is not None and 0 < d_unmet < SMALL_COHORT_THRESHOLD
        suppressed = (d_resp is not None and d_resp < SMALL_COHORT_THRESHOLD) or small_unmet
        hide_cohort_total = d_resp is not None and d_resp < SMALL_COHORT_THRESHOLD

        summaries.append(
            DepartmentSummarySchema(
                department_id=d_id,
                department_name=dept["name"],
                referral_count=d_refs_count if d_refs_count > 0 else None,
                handoff_count=None,  # Consumed from Module 04 when integrated
                weekly_capacity=int(d_cap_latest["weekly_capacity"]) if d_cap_latest else None,
                productive_hours=float(d_cap_latest["productive_hours"]) if d_cap_latest else None,
                administrative_hours=float(d_cap_latest["administrative_hours"]) if d_cap_latest else None,
                current_wait_days=int(d_cap_latest["current_wait_days"]) if d_cap_latest else None,
                backlog_requests=int(d_cap_latest["backlog_requests"]) if d_cap_latest else None,
                survey_responses=None if hide_cohort_total else d_resp,
                survey_invited=d_inv,
                survey_response_rate=None if hide_cohort_total else d_rate,
                reported_unmet_need=None if suppressed else d_unmet,
                privacy_suppressed=suppressed,
                evidence_status="observed" if d_cap_latest else "unknown",
            )
        )
    return summaries


def get_simulation_summaries(db: Session) -> list[dict[str, Any]]:
    """Consume non-fixture persisted simulations from Module 05 if table exists."""
    if not _table_exists(db, "simulations"):
        return []
    from app.modules.workflow.engine import FIXTURE_SIMULATION_IDS

    rows = db.execute(text("SELECT * FROM simulations")).mappings().all()
    results: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        raw_inputs = item.get("inputs")
        if isinstance(raw_inputs, str):
            try:
                raw_inputs = json.loads(raw_inputs)
            except ValueError:
                raw_inputs = {}
        inputs = raw_inputs if isinstance(raw_inputs, dict) else {}
        if (
            item.get("simulation_id") in FIXTURE_SIMULATION_IDS
            or inputs.get("is_fixture")
            or inputs.get("scenario_fixture")
        ):
            continue
        results.append(item)
    return results


def get_intervention_summary(db: Session) -> ActionSummariesSchema:
    """Consume non-fixture institutional action tasks from Module 06."""
    tasks_list: list[dict[str, Any]] = []
    if _table_exists(db, "institutional_tasks"):
        rows = db.execute(
            text("SELECT * FROM institutional_tasks WHERE scenario_id IS NULL")
        ).mappings().all()
        tasks_list = [dict(r) for r in rows]
    elif _table_exists(db, "action_tickets"):
        rows = db.execute(text("SELECT * FROM action_tickets")).mappings().all()
        tasks_list = [dict(r) for r in rows]

    return ActionSummariesSchema(
        total_tasks=len(tasks_list),
        pending_tasks=sum(1 for t in tasks_list if t.get("status") == "pending"),
        in_progress_tasks=sum(1 for t in tasks_list if t.get("status") == "in_progress"),
        completed_tasks=sum(1 for t in tasks_list if t.get("status") == "completed"),
        tasks=tasks_list,
    )


def get_outcome_summary(db: Session) -> OutcomeSummariesSchema:
    """Consume non-fixture post-intervention recovery outcomes from Module 07."""
    outcomes_list: list[dict[str, Any]] = []
    if _table_exists(db, "recovery_outcomes"):
        from app.models.workflow import InstitutionalTask, Intervention, RecoveryOutcome
        from app.modules.workflow.engine import calculate_verification_status, utc_now

        rows = db.scalars(
            select(RecoveryOutcome)
            .where(RecoveryOutcome.scenario_id.is_(None))
            .order_by(RecoveryOutcome.outcome_id)
        ).all()
        tasks = (
            {
                t.task_id: t
                for t in db.scalars(select(InstitutionalTask)).all()
            }
            if _table_exists(db, "institutional_tasks")
            else {}
        )
        interventions = (
            {
                i.intervention_id: i
                for i in db.scalars(select(Intervention)).all()
            }
            if _table_exists(db, "interventions")
            else {}
        )
        today = utc_now().date()
        for o in rows:
            task = tasks.get(o.task_id)
            intervention = interventions.get(o.intervention_id)
            status = calculate_verification_status(
                o,
                task.status if task else "pending",
                reference_date=today,
                intervention=intervention,
                task=task,
            )
            outcomes_list.append(
                {
                    "outcome_id": o.outcome_id,
                    "intervention_id": o.intervention_id,
                    "finding_id": o.finding_id,
                    "simulation_id": o.simulation_id,
                    "task_id": o.task_id,
                    "department_id": o.department_id,
                    "before_wait_days": o.before_wait_days,
                    "after_wait_days": o.after_wait_days,
                    "projected_wait_days": o.projected_wait_days,
                    "verification_status": status,
                    "reassessment_required": o.reassessment_required
                    or status in {"no_improvement", "worsened", "review_required"},
                    "synthetic": o.synthetic,
                }
            )
    elif _table_exists(db, "outcome_evaluations"):
        rows = db.execute(text("SELECT * FROM outcome_evaluations")).mappings().all()
        outcomes_list = [dict(r) for r in rows]

    return OutcomeSummariesSchema(
        total_outcomes=len(outcomes_list),
        improved_count=sum(
            1 for o in outcomes_list if o.get("verification_status") == "improved"
        ),
        no_improvement_count=sum(
            1 for o in outcomes_list if o.get("verification_status") == "no_improvement"
        ),
        worsened_count=sum(
            1 for o in outcomes_list if o.get("verification_status") == "worsened"
        ),
        pending_count=sum(
            1 for o in outcomes_list if o.get("verification_status") == "pending"
        ),
        latest_outcomes=outcomes_list,
    )


def get_priority_findings(
    university_id: str,
    target_dept: str,
    start_str: str,
    end_str: str,
    referral_stats: dict[str, Any],
    booking_stats: dict[str, Any],
    feedback_count: int,
    weekly_capacity_val: int | None,
    weekly_shortage_val: int | None,
    backlog_val: int | None,
    prod_hours_val: float | None,
    admin_hours_val: float | None,
    recoverable_hours: float | None,
    updated_iso: str,
    completed_finding_ids: set[str] | None = None,
) -> list[FindingSchema]:
    """Assemble and deterministically rank evidence-linked priority findings."""
    if target_dept != "D001":
        # Never fabricate or copy D001 evidence-linked findings onto departments
        # that lack booking, referral, feedback, and intervention-option records.
        return []

    curr_ref_count = referral_stats["current_count"]
    prev_ref_count = referral_stats["previous_count"]
    median_wait = booking_stats["median_days"]
    abandoned_count = booking_stats["abandoned_count"]
    pending_count = booking_stats["pending_count"]
    dept_bookings = booking_stats["dept_bookings"]

    raw_findings = [
        FindingSchema(
            id="F001",
            university_id=university_id,
            title="Booking demand exceeds weekly appointment capacity",
            description=(
                f"{target_dept} recorded {curr_ref_count} referrals and {len(dept_bookings)} "
                f"booking attempts against {weekly_capacity_val if weekly_capacity_val is not None else 'Unknown'} weekly slots."
            ),
            problem_type="appointment_delay",
            evidence_status="observed" if weekly_capacity_val is not None else "unknown",
            confidence="high" if weekly_capacity_val is not None else "low",
            priority="high",
            affected_department_ids=[target_dept],
            evidence_ids=["E001"],
            metrics={
                "weekly_capacity": weekly_capacity_val,
                "weekly_shortage": weekly_shortage_val,
                "backlog_requests": backlog_val,
                "median_wait_days": median_wait,
            },
            target_route="/simulator",
            created_at=updated_iso,
            synthetic=True,
            why_attention_needed=(
                f"Unresolved high-priority bottleneck backed by observed records: {target_dept} has "
                f"{backlog_val if backlog_val is not None else 'Unknown'} backlog requests, "
                f"{weekly_capacity_val if weekly_capacity_val is not None else 'Unknown'} weekly slots, "
                f"and a {median_wait if median_wait is not None else 'Unknown'}-day median wait with no verified outcome yet."
            ),
            investigation=FindingInvestigationDetail(
                what_is_known=[
                    f"{curr_ref_count} referrals in {start_str} to {end_str} (vs. {prev_ref_count} previous).",
                    f"{weekly_capacity_val if weekly_capacity_val is not None else 'Unknown'} available slots/week in {target_dept}.",
                    f"Median completed booked wait is {median_wait if median_wait is not None else 'Unknown'} days (n={booking_stats['sample_size']}).",
                ],
                what_is_estimated=[
                    f"Estimated weekly booking shortage: {weekly_shortage_val if weekly_shortage_val is not None else 'Unknown'} slots/week across complete weeks.",
                ],
                what_remains_unknown=[
                    "Students who never approached university services or submitted feedback remain Unknown.",
                ],
                calculation="weekly_shortage = max(0, mean_weekly_booking_attempts - weekly_capacity)",
                assumptions=[
                    "30-minute appointment duration is a synthetic dataset assumption, not a clinical recommendation to shorten sessions.",
                    "Last 2 days of reporting period excluded from weekly slot aggregation.",
                ],
                limitations=[
                    "Backlog-to-wait proxy does not model clinical triage priority.",
                ],
                recommended_action="Evaluate capacity recovery strategies in the Intervention Simulator.",
            ),
        ),
        FindingSchema(
            id="F002",
            university_id=university_id,
            title="High administrative intake workload across counselling staff",
            description=(
                f"{admin_hours_val if admin_hours_val is not None else 'Unknown'} administrative "
                f"hours/week vs. {prod_hours_val if prod_hours_val is not None else 'Unknown'} "
                "productive clinical hours/week; up to "
                f"{recoverable_hours if recoverable_hours is not None else 'Unknown'} hours/week recoverable."
            ),
            problem_type="department_fragmentation",
            evidence_status="estimated" if admin_hours_val is not None else "unknown",
            confidence="moderate" if admin_hours_val is not None else "low",
            priority="high",
            affected_department_ids=[target_dept],
            evidence_ids=["E001"],
            metrics={
                "productive_hours": prod_hours_val,
                "administrative_hours": admin_hours_val,
                "recoverable_admin_hours": recoverable_hours,
            },
            target_route="/human-effort",
            created_at=updated_iso,
            synthetic=True,
            why_attention_needed=(
                f"Estimated operational friction in {target_dept}: "
                f"{admin_hours_val if admin_hours_val is not None else 'Unknown'} admin hrs/week vs. "
                f"{prod_hours_val if prod_hours_val is not None else 'Unknown'} productive hrs/week."
            ),
            investigation=FindingInvestigationDetail(
                what_is_known=[
                    f"5 staff x 8 admin hours/week = {admin_hours_val if admin_hours_val is not None else 'Unknown'} admin hours/week in {target_dept}.",
                ],
                what_is_estimated=[
                    f"Redistributing up to {recoverable_hours if recoverable_hours is not None else 'Unknown'} admin hours/week could release +40 slots/week at 30 min/slot (synthetic assumption).",
                ],
                what_remains_unknown=[
                    "Cross-department handoff counts await Module 04 (Human Effort) integration.",
                ],
                calculation="potential_extra_slots = floor((recoverable_admin_hours * 60) / 30)",
                assumptions=[
                    "Potential administrative time recovery does not automatically become available clinical slots without human review and qualified staffing.",
                ],
                limitations=[
                    "HEI score awaits Module 04 computation; not calculated in Command Center.",
                ],
                recommended_action="Inspect departmental friction in Human Effort Intelligence.",
            ),
        ),
        FindingSchema(
            id="F003",
            university_id=university_id,
            title="Unfulfilled booking attempts and anonymous barrier signals",
            description=(
                f"{abandoned_count} abandoned booking attempts and {feedback_count} voluntary "
                "anonymous barrier reports recorded; evidence conflict E004 flagged."
            ),
            problem_type="rising_demand",
            evidence_status="possible" if abandoned_count > 0 else "unknown",
            confidence="moderate" if abandoned_count > 0 else "low",
            priority="medium",
            affected_department_ids=[target_dept, "D009"],
            evidence_ids=["E001", "E002", "E003", "E004", "E005"],
            metrics={
                "abandoned_attempts": abandoned_count,
                "pending_attempts": pending_count,
                "anonymous_reports": feedback_count,
            },
            target_route="/demand",
            created_at=updated_iso,
            synthetic=True,
            why_attention_needed=(
                f"Possible access friction and voluntary barrier signals ({abandoned_count} abandoned attempts, "
                f"{feedback_count} anonymous submissions) with evidence conflict E004 requiring review."
            ),
            investigation=FindingInvestigationDetail(
                what_is_known=[
                    f"{abandoned_count} abandoned and {pending_count} pending booking attempts in {start_str} to {end_str}.",
                    f"{feedback_count} voluntary anonymous submissions logged separately (submissions do not equal unique students).",
                ],
                what_is_estimated=[
                    "E001 and E003 share source_record_key='booking-current' and are deduplicated.",
                ],
                what_remains_unknown=[
                    "Overlap between abandoned booking attempts and anonymous feedback is unknown; never summed into one demand count.",
                    "240 abandoned attempts represent possible access friction, not verified unmet demand or clinical mental-health need.",
                ],
                calculation="deduplicated_abandoned = count(distinct source_record_key='booking-current')",
                assumptions=[
                    "Raw booking_records.json treated as authoritative over manual summary E004 (190).",
                ],
                limitations=[
                    "D009 survey has 5% response rate (10/200); nonrespondents remain Unknown.",
                ],
                recommended_action="Inspect invisible demand classification in Module 03.",
            ),
        ),
    ]
    ranked = rank_priority_findings(
        [f.model_dump() for f in raw_findings],
        completed_finding_ids=completed_finding_ids,
    )
    return [FindingSchema(**item) for item in ranked]


def get_dashboard_data(
    db: Session,
    university_id: str,
    department_id: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> DashboardResponseSchema:
    """Orchestrate database reads and deterministic analytics for GET /api/dashboard."""
    start_str = start_date or DEFAULT_START
    end_str = end_date or DEFAULT_END
    start_dt = date.fromisoformat(start_str)
    end_dt = date.fromisoformat(end_str)
    window_days = (end_dt - start_dt).days + 1
    prev_end_dt = start_dt - timedelta(days=1)
    prev_start_dt = prev_end_dt - timedelta(days=window_days - 1)
    target_dept = department_id or "D001"
    warnings: list[str] = []

    try:
        university = get_university_profile(db, university_id)
        dept_rows = db.scalars(select(Department).order_by(Department.id)).all()
        referrals_source: list[dict[str, Any]] = []
        if _table_exists(db, "referrals"):
            db_refs = db.scalars(
                select(Referral).where(Referral.university_id == university_id)
            ).all()
            if db_refs:
                referrals_source = [
                    {
                        "referral_id": r.referral_id,
                        "department_id": r.department_id,
                        "date": r.date,
                        "period": r.period,
                    }
                    for r in db_refs
                ]
        simulations_list = get_simulation_summaries(db)
        action_summaries = get_intervention_summary(db)
        outcome_summaries = get_outcome_summary(db)
        has_demand = _table_exists(db, "findings")
        has_effort = _table_exists(db, "process_events")
        has_sim = _table_exists(db, "simulations")
        has_tickets = _table_exists(db, "institutional_tasks") or _table_exists(
            db, "action_tickets"
        )
        has_outcomes = _table_exists(db, "recovery_outcomes") or _table_exists(
            db, "outcome_evaluations"
        )
    except SQLAlchemyError as exc:
        logger.error("Database failure in get_dashboard_data: %s", type(exc).__name__)
        raise HTTPException(
            status_code=503,
            detail="Institutional database is temporarily unavailable.",
        ) from exc

    uni_data = _load_json("university.json")
    bookings_raw: list[dict[str, Any]] = _load_json("booking_records.json")
    feedback_raw: list[dict[str, Any]] = _load_json("student_feedback.json")
    surveys_raw: list[dict[str, Any]] = _load_json("survey_aggregates.json")
    capacity_raw: list[dict[str, Any]] = _load_json("service_capacity.json")
    has_effort = has_effort or bool(capacity_raw)
    evidence_raw: list[dict[str, Any]] = _load_json("evidence_inputs.json")
    interventions_raw: list[dict[str, Any]] = _load_json("intervention_options.json")

    departments = (
        [{"id": d.id, "name": d.name} for d in dept_rows]
        if dept_rows
        else uni_data["departments"]
    )
    if not dept_rows:
        warnings.append("Departments table not seeded; reading shared department list.")
    if not referrals_source:
        referrals_source = _load_json("referrals.json")

    referral_stats = get_referral_growth(
        referrals_source, target_dept, start_dt, end_dt, prev_start_dt, prev_end_dt
    )
    if target_dept != "D001":
        warnings.append(
            f"Shared synthetic referrals dataset contains records for D001 only; "
            f"referral growth for {target_dept} remains Unknown."
        )
    elif referral_stats["note"]:
        warnings.append(str(referral_stats["note"]))

    booking_stats = get_first_appointment_wait(
        bookings_raw, target_dept, start_dt, end_dt
    )
    if booking_stats["invalid_negative_count"] > 0:
        warnings.append(
            f"Excluded {booking_stats['invalid_negative_count']} booking records with negative wait duration."
        )

    dept_feedback = [
        f
        for f in feedback_raw
        if f["department_id"] == target_dept and _in_range(f["date"], start_dt, end_dt)
    ]
    feedback_count = len(dept_feedback)

    dept_capacity_weeks = get_weekly_capacity(
        capacity_raw, target_dept, start_dt, end_dt
    )
    latest_cap = dept_capacity_weeks[-1] if dept_capacity_weeks else None
    weekly_capacity_val = int(latest_cap["weekly_capacity"]) if latest_cap else None
    backlog_val = get_active_waiting_list(
        dept_capacity_weeks, booking_stats["pending_count"]
    )
    prod_hours_val = float(latest_cap["productive_hours"]) if latest_cap else None
    admin_hours_val = float(latest_cap["administrative_hours"]) if latest_cap else None

    historical_trend = get_weekly_trend(
        dept_capacity_weeks,
        referral_stats["current_refs"],
        booking_stats["dept_bookings"],
    )

    if end_dt >= date(2026, 12, 8) and start_dt <= date(2026, 12, 9) and dept_capacity_weeks:
        warnings.append(
            "Last two days of reporting window (2026-12-08 to 2026-12-09) have no "
            "weekly workload records; weekly series covers complete 7-day weeks without extrapolation."
        )
    if not dept_capacity_weeks:
        warnings.append(
            f"No weekly staff capacity or booking records exist for {target_dept} in "
            f"{start_str} to {end_str}; capacity and wait metrics remain Unknown."
        )

    avg_weekly_attempts: float | None = (
        round(
            sum(pt.booking_attempts for pt in historical_trend) / len(historical_trend),
            1,
        )
        if historical_trend
        else None
    )
    pressure_summary = calculate_capacity_pressure(
        avg_weekly_attempts, weekly_capacity_val
    )
    weekly_shortage_val = (
        int(pressure_summary["shortage"])
        if pressure_summary["shortage"] is not None
        else None
    )

    dept_interventions = [
        opt for opt in interventions_raw if opt["department_id"] == target_dept
    ]
    recoverable_hours: float | None = (
        float(max(opt["recover_admin_hours"] for opt in dept_interventions))
        if dept_interventions
        else None
    )

    survey_by_dept = {s["department_id"]: s for s in surveys_raw}
    target_survey = survey_by_dept.get(target_dept)
    survey_responses = int(target_survey["responses"]) if target_survey else None
    survey_invited = int(target_survey["invited"]) if target_survey else None
    survey_unmet = (
        int(target_survey["reported_unmet_need"]) if target_survey else None
    )
    survey_rate = (
        round(survey_responses / survey_invited * 100, 1)
        if survey_responses is not None and survey_invited and survey_invited > 0
        else None
    )

    dedup_seen: set[str] = set()
    evidence_metadata: list[EvidenceDetailSchema] = []
    for ev in evidence_raw:
        key = ev["source_record_key"]
        note = None
        classification = "observed"
        confidence = "high"
        if key in dedup_seen:
            note = "Duplicate export of same source_record_key; excluded from totals."
            classification = "possible"
            confidence = "low"
        else:
            dedup_seen.add(key)
        if ev["evidence_id"] == "E004":
            note = "Conflicts with authoritative booking_records (190 vs 240); flagged, not averaged."
            classification = "possible"
            confidence = "low"
            warnings.append(
                "Evidence E004 (manual summary: 190) conflicts with E001 booking records (240); flagged rather than averaged."
            )
        if ev["evidence_id"] == "E005":
            note = "Low survey response rate (5%, n=10/200); nonrespondents remain Unknown."
            classification = "estimated"
            confidence = "low"

        evidence_metadata.append(
            EvidenceDetailSchema(
                evidence_id=ev["evidence_id"],
                source=ev["source"],
                metric=ev["metric"],
                value=ev["value"],
                unit=ev["unit"],
                period_start=ev["period_start"],
                period_end=ev["period_end"],
                classification=classification,
                confidence=confidence,
                notes=note,
                synthetic=bool(ev.get("synthetic", True)),
            )
        )

    dept_summaries = get_department_summary(
        departments, capacity_raw, referrals_source, surveys_raw, start_dt, end_dt
    )

    improved_finding_ids = {
        str(o["finding_id"])
        for o in outcome_summaries.latest_outcomes
        if o.get("verification_status") == "improved" and o.get("finding_id")
    }
    updated_iso = "2026-12-09T23:59:59Z"
    priority_findings = get_priority_findings(
        university_id=university_id,
        target_dept=target_dept,
        start_str=start_str,
        end_str=end_str,
        referral_stats=referral_stats,
        booking_stats=booking_stats,
        feedback_count=feedback_count,
        weekly_capacity_val=weekly_capacity_val,
        weekly_shortage_val=weekly_shortage_val,
        backlog_val=backlog_val,
        prod_hours_val=prod_hours_val,
        admin_hours_val=admin_hours_val,
        recoverable_hours=recoverable_hours,
        updated_iso=updated_iso,
        completed_finding_ids=improved_finding_ids,
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    return DashboardResponseSchema(
        university=university,
        data_mode="synthetic",
        reporting_period=ReportingPeriod(
            start_date=start_str,
            end_date=end_str,
            previous_start_date=prev_start_dt.isoformat(),
            previous_end_date=prev_end_dt.isoformat(),
            days=window_days,
        ),
        last_data_update=now_iso,
        official_scenario=OfficialScenario(
            referral_increase_percent=40,
            department_count=12,
            typical_wait_days=21,
        ),
        primary_metrics=PrimaryMetricsSchema(
            referral_growth=MetricSchema(
                value=referral_stats["growth_percent"],
                unit="percent",
                source="referrals",
                evidence_status="observed"
                if referral_stats["growth_percent"] is not None
                else "unknown",
                period_start=start_str,
                period_end=end_str,
                sample_size=referral_stats["current_count"],
                updated_at=updated_iso,
                assumptions=(
                    f"{target_dept} department referrals across equal {window_days}-day windows: "
                    f"{referral_stats['previous_count']} previous vs. "
                    f"{referral_stats['current_count']} current (not university-wide)."
                ),
            ),
            fragmented_departments=MetricSchema(
                value=len(departments),
                unit="departments",
                source="departments",
                evidence_status="observed",
                period_start=start_str,
                period_end=end_str,
                sample_size=len(departments),
                updated_at=updated_iso,
            ),
            typical_first_appointment_wait=MetricSchema(
                value=booking_stats["median_days"],
                unit="days",
                source="booking_records.json",
                evidence_status="observed"
                if booking_stats["median_days"] is not None
                else "unknown",
                period_start=start_str,
                period_end=end_str,
                sample_size=booking_stats["sample_size"]
                if booking_stats["sample_size"] > 0
                else None,
                updated_at=updated_iso,
                assumptions="Median wait among completed first bookings; queue age tracked separately.",
            ),
            active_waiting_list=MetricSchema(
                value=backlog_val,
                unit="requests",
                source="service_capacity.json",
                evidence_status="observed" if backlog_val is not None else "unknown",
                period_start=start_str,
                period_end=end_str,
                sample_size=None,
                updated_at=updated_iso,
            ),
            abandoned_booking_attempts=MetricSchema(
                value=booking_stats["abandoned_count"]
                if booking_stats["dept_bookings"]
                else None,
                unit="attempts",
                source="booking_records.json",
                evidence_status="possible"
                if booking_stats["dept_bookings"]
                else "unknown",
                period_start=start_str,
                period_end=end_str,
                sample_size=len(booking_stats["dept_bookings"])
                if booking_stats["dept_bookings"]
                else None,
                updated_at=updated_iso,
                assumptions="Possible access friction; never summed with queue or anonymous reports.",
            ),
            weekly_appointment_capacity=MetricSchema(
                value=weekly_capacity_val,
                unit="slots/week",
                source="service_capacity.json",
                evidence_status="observed"
                if weekly_capacity_val is not None
                else "unknown",
                period_start=start_str,
                period_end=end_str,
                sample_size=len(dept_capacity_weeks) if dept_capacity_weeks else None,
                updated_at=updated_iso,
                assumptions="Available 30-min slots (synthetic assumption, not a recommendation to shorten sessions), distinct from total working hours.",
            ),
            unknown_demand=MetricSchema(
                value=None,
                unit="unknown",
                source="evidence_validation",
                evidence_status="unknown",
                period_start=start_str,
                period_end=end_str,
                sample_size=None,
                updated_at=updated_iso,
                assumptions="Completely silent/unobserved demand stays Unknown (null), never zero.",
            ),
        ),
        demand_summary=DemandSummarySchema(
            visible_referrals_current=referral_stats["current_count"],
            visible_referrals_previous=referral_stats["previous_count"],
            referral_growth_percent=referral_stats["growth_percent"],
            abandoned_booking_attempts=booking_stats["abandoned_count"],
            pending_booking_attempts=booking_stats["pending_count"],
            anonymous_reports=feedback_count,
            unknown_demand=None,
            survey_tsc_percent=None,
            survey_udr_percent=None,
            survey_udm_percent=None,
            survey_sample_size=survey_responses,
            survey_invited=survey_invited,
            survey_reported_unmet_need=survey_unmet,
            survey_response_rate_percent=survey_rate,
            evidence_status="observed" if booking_stats["dept_bookings"] else "unknown",
        ),
        effort_summary=EffortSummarySchema(
            department_id=target_dept,
            productive_hours_per_week=prod_hours_val,
            administrative_hours_per_week=admin_hours_val,
            recoverable_admin_hours=recoverable_hours,
            hei_score=None,
            evidence_status="estimated" if admin_hours_val is not None else "unknown",
        ),
        weekly_capacity_shortage=MetricSchema(
            value=weekly_shortage_val,
            unit="slots/week",
            source="booking_records.json + service_capacity.json",
            evidence_status="estimated" if weekly_shortage_val is not None else "unknown",
            period_start=start_str,
            period_end=end_str,
            sample_size=len(historical_trend) if historical_trend else None,
            updated_at=updated_iso,
        ),
        recoverable_staff_hours=MetricSchema(
            value=recoverable_hours,
            unit="hours/week",
            source="intervention_options.json",
            evidence_status="estimated" if recoverable_hours is not None else "unknown",
            period_start=start_str,
            period_end=end_str,
            sample_size=None,
            updated_at=updated_iso,
        ),
        historical_trend=historical_trend,
        priority_findings=priority_findings,
        evidence_metadata=evidence_metadata,
        department_summaries=dept_summaries,
        simulations=simulations_list,
        action_summaries=action_summaries,
        outcome_summaries=outcome_summaries,
        warnings=warnings,
        module_availability=ModuleAvailabilitySchema(
            demand_module=has_demand,
            effort_module=has_effort,
            simulator_module=has_sim,
            ticketing_module=has_tickets,
            recovery_module=has_outcomes,
        ),
    )


def get_finding_detail(
    db: Session,
    university_id: str,
    finding_id: str,
    department_id: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> dict[str, Any]:
    """Retrieve a single validated finding and its authorized supporting evidence."""
    dashboard = get_dashboard_data(
        db=db,
        university_id=university_id,
        department_id=department_id,
        start_date=start_date,
        end_date=end_date,
    )
    finding = next(
        (f for f in dashboard.priority_findings if f.id == finding_id),
        None,
    )
    if finding is None:
        if department_id and department_id != "D001":
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Finding '{finding_id}' is not supported for department '{department_id}'; "
                    "validated demand findings currently exist for D001 only."
                ),
            )
        raise HTTPException(
            status_code=404,
            detail=f"Finding '{finding_id}' was not found for university '{university_id}'.",
        )
    attached_evidence = [
        ev.model_dump()
        for ev in dashboard.evidence_metadata
        if ev.evidence_id in finding.evidence_ids
    ]
    return {
        "finding": finding.model_dump(),
        "evidence": attached_evidence,
    }


# Backward-compatible alias
build_dashboard_summary = get_dashboard_data
