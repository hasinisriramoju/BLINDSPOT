from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import LeadershipUser, enforce_university_scope, get_leadership_user
from app.core.findings import resolve_department_baseline, verify_outcome_baseline
from app.database import get_db
from app.models.department import Department
from app.models.workflow import (
    InstitutionalTask,
    Intervention,
    RecoveryOutcome,
)
from app.modules.simulator.models import Simulation
from app.modules.workflow import engine as workflow_engine
from app.modules.workflow.engine import (
    STRATEGY_TITLES,
    are_reporting_periods_comparable,
    build_default_due_date,
    calculate_verification_status,
    dispatch_institutional_ticket,
    get_servicenow_integration_status,
    is_fixture_simulation,
    next_sequence_id,
    parse_iso_date,
    resolve_implementation_date,
    validate_simulation_for_approval,
)

router = APIRouter(prefix="/api", tags=["Reverse Ticketing & Demand Recovery"])

VALID_TASK_STATUSES = {"pending", "in_progress", "completed", "cancelled"}


class ApproveInterventionRequest(BaseModel):
    simulation_id: str
    due_date: str | None = None
    title: str | None = None
    approval_notes: str | None = None
    assigned_owner: str | None = None


class UpdateTaskRequest(BaseModel):
    status: str
    due_date: str | None = None


class ReassessOutcomeRequest(BaseModel):
    review_notes: str = Field(..., min_length=3)
    trigger_reassessment: bool = True
    after_wait_days: int | None = None
    after_abandoned_attempts: int | None = None
    after_booking_attempts: int | None = None
    after_period_start: str | None = None
    after_period_end: str | None = None


@router.get("/workflow/integration-status")
def workflow_integration_status(
    university_id: str | None = Query(default=None),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    return get_servicenow_integration_status()


@router.get("/simulations")
def list_simulations(
    department_id: str | None = Query(default=None),
    include_fixtures: bool = Query(default=False),
    university_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    stmt = select(Simulation).order_by(Simulation.simulation_id)
    if department_id:
        stmt = stmt.where(Simulation.department_id == department_id)
    sims = db.scalars(stmt).all()

    approved_sim_ids = set(db.scalars(select(Intervention.simulation_id)).all())

    results = []
    for s in sims:
        is_fixture = is_fixture_simulation(s)
        if is_fixture and not include_fixtures:
            continue
        inputs = s.inputs or {}
        outputs = s.outputs or {}
        results.append(
            {
                "simulation_id": s.simulation_id,
                "finding_id": s.finding_id,
                "department_id": s.department_id,
                "strategy": s.strategy,
                "scenario": outputs.get("scenario") or inputs.get("scenario"),
                "projected_weekly_capacity": s.projected_weekly_capacity,
                "projected_wait_days": s.projected_wait_days,
                "projected_backlog": (outputs.get("selected_scenario") or {}).get("projected_backlog"),
                "estimated_cost": s.estimated_cost,
                "feasible": s.feasible,
                "operationally_verified": bool(inputs.get("operationally_verified", False)),
                "within_budget": outputs.get("within_budget"),
                "recovery_cost_unknown": bool(outputs.get("recovery_cost_unknown", False)),
                "operational_review": inputs.get("operational_review"),
                "assumptions": s.assumptions,
                "inputs": getattr(s, "inputs", None),
                "outputs": getattr(s, "outputs", None),
                "already_approved": s.simulation_id in approved_sim_ids,
                "is_fixture": is_fixture,
                "synthetic": s.synthetic,
            }
        )
    return results


@router.post("/interventions/approve")
def approve_intervention(
    payload: ApproveInterventionRequest,
    university_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)

    if payload.due_date is not None and parse_iso_date(payload.due_date) is None:
        raise HTTPException(
            status_code=400,
            detail="due_date must use ISO 8601 format (YYYY-MM-DD).",
        )

    sim = db.get(Simulation, payload.simulation_id)
    if not sim:
        raise HTTPException(
            status_code=404,
            detail=f"Persisted simulation '{payload.simulation_id}' not found. Run a simulation before approving.",
        )

    try:
        validate_simulation_for_approval(sim)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    existing = db.scalar(
        select(Intervention).where(Intervention.simulation_id == payload.simulation_id)
    )
    if existing:
        existing_task = db.get(InstitutionalTask, existing.task_id)
        return {
            "intervention_id": existing.intervention_id,
            "simulation_id": existing.simulation_id,
            "finding_id": existing.finding_id,
            "department_id": existing.department_id,
            "task_id": existing.task_id,
            "status": existing.status,
            "external_ticket_number": existing_task.external_ticket_number if existing_task else None,
            "integration_mode": existing_task.integration_mode if existing_task else None,
            "due_date": existing_task.due_date if existing_task else None,
            "approved_by": existing.approved_by,
            "duplicate_prevented": True,
        }

    dept = db.get(Department, sim.department_id)
    dept_name = dept.name if dept else sim.department_id
    assigned_owner = payload.assigned_owner or f"{dept_name} Lead"

    intervention_id = next_sequence_id(db, Intervention, "intervention_id", "I")
    task_id = next_sequence_id(db, InstitutionalTask, "task_id", "T")
    outcome_id = next_sequence_id(db, RecoveryOutcome, "outcome_id", "O")

    task_title = payload.title or STRATEGY_TITLES.get(
        sim.strategy, f"Execute intervention: {sim.strategy.replace('_', ' ')}"
    )
    due_date = payload.due_date or build_default_due_date(7)

    ext_ticket, integration_mode = dispatch_institutional_ticket(
        title=task_title,
        department_id=sim.department_id,
        finding_id=sim.finding_id,
        simulation_id=sim.simulation_id,
    )

    approver_name = getattr(user, "name", None) or getattr(user, "email", None) or "Director of Student Wellbeing"
    baseline = resolve_department_baseline(sim.department_id)

    now_ts = workflow_engine.utc_now()
    intervention = Intervention(
        intervention_id=intervention_id,
        simulation_id=sim.simulation_id,
        finding_id=sim.finding_id,
        department_id=sim.department_id,
        task_id=task_id,
        status="approved",
        approved_by=approver_name,
        approval_notes=payload.approval_notes,
        scenario_id=None,
        synthetic=sim.synthetic,
        approved_at=now_ts,
    )

    task = InstitutionalTask(
        task_id=task_id,
        intervention_id=intervention_id,
        finding_id=sim.finding_id,
        simulation_id=sim.simulation_id,
        department_id=sim.department_id,
        title=task_title,
        status="pending",
        due_date=due_date,
        external_ticket_number=ext_ticket,
        integration_mode=integration_mode,
        scenario_id=None,
        synthetic=sim.synthetic,
        updated_at=now_ts,
    )

    outcome = RecoveryOutcome(
        outcome_id=outcome_id,
        intervention_id=intervention_id,
        finding_id=sim.finding_id,
        simulation_id=sim.simulation_id,
        task_id=task_id,
        department_id=sim.department_id,
        before_wait_days=baseline["before_wait_days"],
        before_abandoned_attempts=baseline["before_abandoned_attempts"],
        before_booking_attempts=baseline["before_booking_attempts"],
        before_period_start=baseline["before_period_start"],
        before_period_end=baseline["before_period_end"],
        projected_wait_days=sim.projected_wait_days,
        projected_weekly_capacity=sim.projected_weekly_capacity,
        after_wait_days=None,
        after_abandoned_attempts=None,
        after_booking_attempts=None,
        after_period_start=None,
        after_period_end=None,
        scenario_id=None,
        synthetic=sim.synthetic,
    )

    db.add(intervention)
    db.flush()
    db.add(task)
    db.flush()
    db.add(outcome)
    db.commit()

    return {
        "intervention_id": intervention.intervention_id,
        "simulation_id": intervention.simulation_id,
        "finding_id": intervention.finding_id,
        "department_id": intervention.department_id,
        "task_id": intervention.task_id,
        "outcome_id": outcome.outcome_id,
        "status": intervention.status,
        "external_ticket_number": task.external_ticket_number,
        "integration_mode": task.integration_mode,
        "due_date": task.due_date,
        "approved_by": intervention.approved_by,
        "assigned_owner": assigned_owner,
        "duplicate_prevented": False,
    }


@router.get("/tasks")
def list_tasks(
    department_id: str | None = Query(default=None),
    status: str | None = Query(default=None),
    scenario_id: str | None = Query(default=None),
    include_fixtures: bool = Query(default=True),
    university_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    stmt = select(InstitutionalTask).order_by(InstitutionalTask.task_id)
    if department_id:
        stmt = stmt.where(InstitutionalTask.department_id == department_id)
    if status:
        stmt = stmt.where(InstitutionalTask.status == status)
    if scenario_id:
        stmt = stmt.where(InstitutionalTask.scenario_id == scenario_id)
    elif not include_fixtures:
        stmt = stmt.where(InstitutionalTask.scenario_id.is_(None))

    tasks = db.scalars(stmt).all()
    dept_map = {d.id: d.name for d in db.scalars(select(Department)).all()}
    interventions = {
        i.intervention_id: i for i in db.scalars(select(Intervention)).all()
    }

    results = []
    for t in tasks:
        inv = interventions.get(t.intervention_id)
        dept_name = dept_map.get(t.department_id, t.department_id)
        results.append(
            {
                "task_id": t.task_id,
                "intervention_id": t.intervention_id,
                "department_id": t.department_id,
                "title": t.title,
                "status": t.status,
                "due_date": t.due_date,
                "finding_id": t.finding_id,
                "simulation_id": t.simulation_id,
                "department_name": dept_name,
                "assigned_owner": f"{dept_name} Lead",
                "external_ticket_number": t.external_ticket_number,
                "integration_mode": t.integration_mode,
                "approved_by": inv.approved_by if inv else "Director of Student Wellbeing",
                "approval_notes": inv.approval_notes if inv else None,
                "scenario_id": t.scenario_id,
                "is_fixture": bool(t.scenario_id),
                "synthetic": t.synthetic,
            }
        )
    return results


@router.patch("/tasks/{task_id}")
def update_task(
    task_id: str,
    payload: UpdateTaskRequest,
    university_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    if payload.status not in VALID_TASK_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid task status '{payload.status}'. Allowed: {sorted(VALID_TASK_STATUSES)}",
        )
    if payload.due_date is not None and parse_iso_date(payload.due_date) is None:
        raise HTTPException(
            status_code=400,
            detail="due_date must use ISO 8601 format (YYYY-MM-DD).",
        )

    task = db.get(InstitutionalTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")

    prev_status = task.status
    task.status = payload.status
    if payload.status != prev_status and not (
        prev_status == "completed" and payload.status == "completed"
    ):
        task.updated_at = workflow_engine.utc_now()
    if payload.due_date:
        task.due_date = payload.due_date
    db.commit()
    db.refresh(task)

    return {
        "task_id": task.task_id,
        "intervention_id": task.intervention_id,
        "department_id": task.department_id,
        "title": task.title,
        "status": task.status,
        "due_date": task.due_date,
        "finding_id": task.finding_id,
        "simulation_id": task.simulation_id,
        "external_ticket_number": task.external_ticket_number,
        "integration_mode": task.integration_mode,
        "is_fixture": bool(task.scenario_id),
        "synthetic": task.synthetic,
    }


@router.get("/recovery")
def list_recovery_outcomes(
    department_id: str | None = Query(default=None),
    scenario_id: str | None = Query(default=None),
    include_fixtures: bool = Query(default=True),
    university_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    stmt = select(RecoveryOutcome).order_by(RecoveryOutcome.outcome_id)
    if department_id:
        stmt = stmt.where(RecoveryOutcome.department_id == department_id)
    if scenario_id:
        stmt = stmt.where(RecoveryOutcome.scenario_id == scenario_id)
    elif not include_fixtures:
        stmt = stmt.where(RecoveryOutcome.scenario_id.is_(None))

    outcomes = db.scalars(stmt).all()
    tasks = {t.task_id: t for t in db.scalars(select(InstitutionalTask)).all()}
    interventions = {
        i.intervention_id: i for i in db.scalars(select(Intervention)).all()
    }
    sims = {s.simulation_id: s for s in db.scalars(select(Simulation)).all()}
    dept_map = {d.id: d.name for d in db.scalars(select(Department)).all()}
    today = workflow_engine.utc_now().date()

    results = []
    for o in outcomes:
        task = tasks.get(o.task_id)
        intervention = interventions.get(o.intervention_id)
        sim = sims.get(o.simulation_id)
        task_status = task.status if task else "pending"
        verification_status = calculate_verification_status(
            o,
            task_status,
            reference_date=today,
            intervention=intervention,
            task=task,
        )
        if (
            verification_status == "pending"
            and o.after_period_start is None
            and o.after_period_end is None
        ):
            period_comparable, period_note = (
                False,
                "Awaiting post-implementation measurements",
            )
        else:
            period_comparable, period_note = are_reporting_periods_comparable(o)
        after_end = parse_iso_date(o.after_period_end)
        period_is_future = bool(after_end and after_end > today and not o.scenario_id)
        observation_complete = bool(
            o.scenario_id
            or (
                after_end is not None
                and after_end <= today
                and o.after_wait_days is not None
                and o.after_abandoned_attempts is not None
            )
        )
        impl_date = resolve_implementation_date(intervention, task)
        if o.scenario_id:
            baseline_valid, baseline_note = True, "Synthetic fixture baseline."
        else:
            baseline_valid, baseline_note = verify_outcome_baseline(
                department_id=o.department_id,
                before_wait_days=o.before_wait_days,
                before_abandoned_attempts=o.before_abandoned_attempts,
                before_booking_attempts=o.before_booking_attempts,
                before_period_start=o.before_period_start,
                before_period_end=o.before_period_end,
            )
        denominator_valid = bool(
            o.before_booking_attempts
            and o.after_booking_attempts
            and o.before_booking_attempts > 0
            and o.after_booking_attempts > 0
        )
        proj_wait = (
            o.projected_wait_days
            if o.projected_wait_days is not None
            else (sim.projected_wait_days if sim else None)
        )
        proj_cap = (
            o.projected_weekly_capacity
            if o.projected_weekly_capacity is not None
            else (sim.projected_weekly_capacity if sim else None)
        )
        is_fixture = bool(o.scenario_id)
        before_period_label = (
            f"{o.before_period_start} to {o.before_period_end}"
            if o.before_period_start and o.before_period_end
            else "Unassigned"
        )
        after_period_label = (
            f"{o.after_period_start} to {o.after_period_end}"
            if o.after_period_start and o.after_period_end
            else "Pending observation window"
        )

        results.append(
            {
                "outcome_id": o.outcome_id,
                "intervention_id": o.intervention_id,
                "finding_id": o.finding_id,
                "before_wait_days": o.before_wait_days,
                "after_wait_days": o.after_wait_days,
                "before_abandoned_attempts": o.before_abandoned_attempts,
                "after_abandoned_attempts": o.after_abandoned_attempts,
                "verification_status": verification_status,
                "synthetic": o.synthetic,
                "is_fixture": is_fixture,
                "measurement_source": (
                    "synthetic_fixture"
                    if is_fixture
                    else ("synthetic_demo_baseline" if o.synthetic else "observed")
                ),
                "simulation_id": o.simulation_id,
                "task_id": o.task_id,
                "task_status": task_status,
                "external_ticket_number": task.external_ticket_number if task else None,
                "department_id": o.department_id,
                "department_name": dept_map.get(o.department_id, o.department_id),
                "strategy": sim.strategy if sim else "redistribute_workload",
                "projected_wait_days": proj_wait,
                "projected_weekly_capacity": proj_cap,
                "before_booking_attempts": o.before_booking_attempts,
                "after_booking_attempts": o.after_booking_attempts,
                "before_period": before_period_label,
                "after_period": after_period_label,
                "period_comparable": period_comparable,
                "period_comparison_note": period_note,
                "period_is_future": period_is_future,
                "observation_complete": observation_complete,
                "baseline_valid": baseline_valid,
                "baseline_validation_note": baseline_note,
                "implementation_date": impl_date.isoformat() if impl_date else None,
                "denominator_valid": denominator_valid,
                "baseline_metrics": {
                    "wait_days": o.before_wait_days,
                    "abandoned_attempts": o.before_abandoned_attempts,
                    "booking_attempts": o.before_booking_attempts,
                    "period": before_period_label,
                },
                "projected_metrics": {
                    "wait_days": proj_wait,
                    "weekly_capacity": proj_cap,
                },
                "observed_metrics": {
                    "wait_days": o.after_wait_days,
                    "abandoned_attempts": o.after_abandoned_attempts,
                    "booking_attempts": o.after_booking_attempts,
                    "period": after_period_label,
                },
                "scenario_id": o.scenario_id,
                "reassessment_required": o.reassessment_required
                or verification_status in {"no_improvement", "worsened", "review_required"},
                "review_notes": o.review_notes,
            }
        )
    return results


@router.post("/recovery/{outcome_id}/reassess")
def reassess_recovery_outcome(
    outcome_id: str,
    payload: ReassessOutcomeRequest,
    university_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, university_id)
    outcome = db.get(RecoveryOutcome, outcome_id)
    if not outcome:
        raise HTTPException(status_code=404, detail=f"Recovery outcome '{outcome_id}' not found.")

    if payload.after_wait_days is not None and payload.after_wait_days < 0:
        raise HTTPException(status_code=400, detail="after_wait_days cannot be negative.")
    if payload.after_abandoned_attempts is not None and payload.after_abandoned_attempts < 0:
        raise HTTPException(status_code=400, detail="after_abandoned_attempts cannot be negative.")
    if payload.after_booking_attempts is not None and payload.after_booking_attempts <= 0:
        raise HTTPException(status_code=400, detail="after_booking_attempts must be greater than zero.")

    if payload.after_period_start is not None and parse_iso_date(payload.after_period_start) is None:
        raise HTTPException(status_code=400, detail="after_period_start must be ISO 8601 (YYYY-MM-DD).")
    if payload.after_period_end is not None and parse_iso_date(payload.after_period_end) is None:
        raise HTTPException(status_code=400, detail="after_period_end must be ISO 8601 (YYYY-MM-DD).")

    next_start = payload.after_period_start if payload.after_period_start is not None else outcome.after_period_start
    next_end = payload.after_period_end if payload.after_period_end is not None else outcome.after_period_end
    if next_start and next_end and parse_iso_date(next_end) < parse_iso_date(next_start):  # type: ignore[operator]
        raise HTTPException(status_code=400, detail="after_period_end cannot precede after_period_start.")

    next_abandoned = (
        payload.after_abandoned_attempts
        if payload.after_abandoned_attempts is not None
        else outcome.after_abandoned_attempts
    )
    next_attempts = (
        payload.after_booking_attempts
        if payload.after_booking_attempts is not None
        else outcome.after_booking_attempts
    )
    if next_abandoned is not None and next_attempts is not None and next_abandoned > next_attempts:
        raise HTTPException(
            status_code=400,
            detail="after_abandoned_attempts cannot exceed after_booking_attempts.",
        )

    task = db.get(InstitutionalTask, outcome.task_id)
    intervention = db.get(Intervention, outcome.intervention_id)
    recording_observations = any(
        val is not None
        for val in (
            payload.after_wait_days,
            payload.after_abandoned_attempts,
            payload.after_booking_attempts,
            payload.after_period_start,
            payload.after_period_end,
        )
    )

    if not outcome.scenario_id and recording_observations:
        if task is None or task.status != "completed":
            raise HTTPException(
                status_code=400,
                detail="Post-intervention outcome measurements cannot be recorded before the institutional task is completed.",
            )
        baseline_ok, baseline_note = verify_outcome_baseline(
            department_id=outcome.department_id,
            before_wait_days=outcome.before_wait_days,
            before_abandoned_attempts=outcome.before_abandoned_attempts,
            before_booking_attempts=outcome.before_booking_attempts,
            before_period_start=outcome.before_period_start,
            before_period_end=outcome.before_period_end,
        )
        if not baseline_ok:
            raise HTTPException(status_code=400, detail=baseline_note)

        impl_date = resolve_implementation_date(intervention, task)
        parsed_next_start = parse_iso_date(next_start)
        if impl_date is not None and parsed_next_start is not None and parsed_next_start <= impl_date:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Post-intervention observation period ({parsed_next_start.isoformat()}) "
                    f"must begin strictly after documented intervention implementation ({impl_date.isoformat()})."
                ),
            )

    if payload.after_wait_days is not None:
        outcome.after_wait_days = payload.after_wait_days
    if payload.after_abandoned_attempts is not None:
        outcome.after_abandoned_attempts = payload.after_abandoned_attempts
    if payload.after_booking_attempts is not None:
        outcome.after_booking_attempts = payload.after_booking_attempts
    if payload.after_period_start is not None:
        outcome.after_period_start = payload.after_period_start
    if payload.after_period_end is not None:
        outcome.after_period_end = payload.after_period_end

    today = workflow_engine.utc_now().date()
    outcome.review_notes = payload.review_notes
    outcome.reassessment_required = payload.trigger_reassessment
    outcome.reassessed_at = workflow_engine.utc_now()

    db.commit()
    db.refresh(outcome)

    verification_status = calculate_verification_status(
        outcome,
        task.status if task else "pending",
        reference_date=today,
        intervention=intervention,
        task=task,
    )
    period_comparable, period_note = are_reporting_periods_comparable(outcome)
    after_end = parse_iso_date(outcome.after_period_end)
    period_is_future = bool(after_end and after_end > today and not outcome.scenario_id)

    return {
        "outcome_id": outcome.outcome_id,
        "verification_status": verification_status,
        "reassessment_required": outcome.reassessment_required,
        "review_notes": outcome.review_notes,
        "after_booking_attempts": outcome.after_booking_attempts,
        "period_comparable": period_comparable,
        "period_comparison_note": period_note,
        "period_is_future": period_is_future,
        "observation_complete": bool(after_end and after_end <= today),
        "synthetic": outcome.synthetic,
    }