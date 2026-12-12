from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import LeadershipUser, enforce_university_scope, get_leadership_user
from app.database import get_db
from app.models.department import Department
from app.models.workflow import (
    InstitutionalTask,
    Intervention,
    RecoveryOutcome,
)
from app.modules.simulator.models import Simulation
from app.modules.workflow.engine import (
    FIXTURE_SIMULATION_IDS,
    STRATEGY_TITLES,
    are_reporting_periods_comparable,
    build_default_due_date,
    calculate_verification_status,
    dispatch_institutional_ticket,
    next_sequence_id,
    validate_simulation_for_approval,
)

router = APIRouter(prefix="/api", tags=["Reverse Ticketing & Demand Recovery"])

VALID_TASK_STATUSES = {"pending", "in_progress", "completed", "cancelled"}


class ApproveInterventionRequest(BaseModel):
    simulation_id: str
    due_date: str | None = None
    title: str | None = None
    approval_notes: str | None = None


class UpdateTaskRequest(BaseModel):
    status: str
    due_date: str | None = None


class ReassessOutcomeRequest(BaseModel):
    review_notes: str = Field(..., min_length=3)
    trigger_reassessment: bool = True
    after_wait_days: int | None = None
    after_abandoned_attempts: int | None = None


@router.get("/simulations")
def list_simulations(
    department_id: str | None = Query(default=None),
    include_fixtures: bool = Query(default=False),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)
    stmt = select(Simulation).order_by(Simulation.simulation_id)
    if department_id:
        stmt = stmt.where(Simulation.department_id == department_id)
    sims = db.scalars(stmt).all()

    approved_sim_ids = set(db.scalars(select(Intervention.simulation_id)).all())

    results = []
    for s in sims:
        is_fixture = s.simulation_id in FIXTURE_SIMULATION_IDS
        if is_fixture and not include_fixtures:
            continue
        results.append(
            {
                "simulation_id": s.simulation_id,
                "finding_id": s.finding_id,
                "department_id": s.department_id,
                "strategy": s.strategy,
                "projected_weekly_capacity": s.projected_weekly_capacity,
                "projected_wait_days": s.projected_wait_days,
                "estimated_cost": s.estimated_cost,
                "feasible": s.feasible,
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
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)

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
        return {
            "intervention_id": existing.intervention_id,
            "simulation_id": existing.simulation_id,
            "finding_id": existing.finding_id,
            "department_id": existing.department_id,
            "task_id": existing.task_id,
            "status": existing.status,
        }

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
    )

    outcome = RecoveryOutcome(
        outcome_id=outcome_id,
        intervention_id=intervention_id,
        finding_id=sim.finding_id,
        simulation_id=sim.simulation_id,
        task_id=task_id,
        department_id=sim.department_id,
        before_wait_days=21,
        before_abandoned_attempts=240,
        before_booking_attempts=700,
        before_period_start="2026-11-10",
        before_period_end="2026-12-09",
        projected_wait_days=sim.projected_wait_days,
        projected_weekly_capacity=sim.projected_weekly_capacity,
        after_wait_days=None,
        after_abandoned_attempts=None,
        after_booking_attempts=None,
        after_period_start="2026-12-18",
        after_period_end="2027-01-16",
        scenario_id=None,
        synthetic=sim.synthetic,
    )

    db.add(intervention)
    db.add(task)
    db.add(outcome)
    db.commit()

    return {
        "intervention_id": intervention.intervention_id,
        "simulation_id": intervention.simulation_id,
        "finding_id": intervention.finding_id,
        "department_id": intervention.department_id,
        "task_id": intervention.task_id,
        "status": intervention.status,
    }


@router.get("/tasks")
def list_tasks(
    department_id: str | None = Query(default=None),
    status: str | None = Query(default=None),
    scenario_id: str | None = Query(default=None),
    include_fixtures: bool = Query(default=True),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)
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
                "department_name": dept_map.get(t.department_id, t.department_id),
                "external_ticket_number": t.external_ticket_number,
                "integration_mode": t.integration_mode,
                "approved_by": inv.approved_by if inv else "Director of Student Wellbeing",
                "approval_notes": inv.approval_notes if inv else None,
                "scenario_id": t.scenario_id,
                "synthetic": t.synthetic,
            }
        )
    return results


@router.patch("/tasks/{task_id}")
def update_task(
    task_id: str,
    payload: UpdateTaskRequest,
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)
    if payload.status not in VALID_TASK_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid task status '{payload.status}'. Allowed: {sorted(VALID_TASK_STATUSES)}",
        )

    task = db.get(InstitutionalTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")

    task.status = payload.status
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
        "synthetic": task.synthetic,
    }


@router.get("/recovery")
def list_recovery_outcomes(
    department_id: str | None = Query(default=None),
    scenario_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)
    stmt = select(RecoveryOutcome).order_by(RecoveryOutcome.outcome_id)
    if department_id:
        stmt = stmt.where(RecoveryOutcome.department_id == department_id)
    if scenario_id:
        stmt = stmt.where(RecoveryOutcome.scenario_id == scenario_id)

    outcomes = db.scalars(stmt).all()
    tasks = {t.task_id: t for t in db.scalars(select(InstitutionalTask)).all()}
    sims = {s.simulation_id: s for s in db.scalars(select(Simulation)).all()}
    dept_map = {d.id: d.name for d in db.scalars(select(Department)).all()}

    results = []
    for o in outcomes:
        task = tasks.get(o.task_id)
        sim = sims.get(o.simulation_id)
        task_status = task.status if task else "pending"
        verification_status = calculate_verification_status(o, task_status)
        period_comparable, period_note = are_reporting_periods_comparable(o)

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
                "simulation_id": o.simulation_id,
                "task_id": o.task_id,
                "task_status": task_status,
                "external_ticket_number": task.external_ticket_number if task else None,
                "department_id": o.department_id,
                "department_name": dept_map.get(o.department_id, o.department_id),
                "strategy": sim.strategy if sim else "redistribute_workload",
                "projected_wait_days": o.projected_wait_days
                if o.projected_wait_days is not None
                else (sim.projected_wait_days if sim else None),
                "projected_weekly_capacity": o.projected_weekly_capacity
                if o.projected_weekly_capacity is not None
                else (sim.projected_weekly_capacity if sim else None),
                "before_booking_attempts": o.before_booking_attempts,
                "after_booking_attempts": o.after_booking_attempts,
                "before_period": f"{o.before_period_start} to {o.before_period_end}"
                if o.before_period_start
                else "2026-11-10 to 2026-12-09",
                "after_period": f"{o.after_period_start} to {o.after_period_end}"
                if o.after_period_start
                else "2026-12-18 to 2027-01-16",
                "period_comparable": period_comparable,
                "period_comparison_note": period_note,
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
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)
    outcome = db.get(RecoveryOutcome, outcome_id)
    if not outcome:
        raise HTTPException(status_code=404, detail=f"Recovery outcome '{outcome_id}' not found.")

    if payload.after_wait_days is not None:
        outcome.after_wait_days = payload.after_wait_days
    if payload.after_abandoned_attempts is not None:
        outcome.after_abandoned_attempts = payload.after_abandoned_attempts
        if outcome.after_booking_attempts is None:
            outcome.after_booking_attempts = outcome.before_booking_attempts

    outcome.review_notes = payload.review_notes
    outcome.reassessment_required = payload.trigger_reassessment
    outcome.reassessed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(outcome)

    task = db.get(InstitutionalTask, outcome.task_id)
    verification_status = calculate_verification_status(
        outcome, task.status if task else "pending"
    )

    return {
        "outcome_id": outcome.outcome_id,
        "verification_status": verification_status,
        "reassessment_required": outcome.reassessment_required,
        "review_notes": outcome.review_notes,
    }