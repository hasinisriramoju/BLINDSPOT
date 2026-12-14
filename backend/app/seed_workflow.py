import json
from pathlib import Path
from app.database import Base, SessionLocal, engine
from app.models.workflow import (
    InstitutionalTask,
    Intervention,
    RecoveryOutcome,
)
from app.modules.simulator.models import Simulation
from app.seed import seed_database

ROOT_DIR = Path(__file__).resolve().parents[2]
SCENARIOS_FILE = ROOT_DIR / "data" / "seed" / "fixtures" / "workflow_scenarios.json"


def seed_workflow_scenarios(session_factory=SessionLocal, db_engine=engine) -> dict[str, int]:
    seed_database(session_factory=session_factory, db_engine=db_engine)
    Base.metadata.create_all(bind=db_engine)

    with open(SCENARIOS_FILE, encoding="utf-8") as file:
        scenarios = json.load(file)

    with session_factory() as db:
        for item in scenarios:
            scenario_id = item["scenario_id"]
            sim = item["simulation"]
            inv = item["intervention"]
            task = item["task"]
            rec = item["recovery_measurement"]
            is_synthetic = bool(item.get("synthetic", True))

            if db.get(Simulation, sim["simulation_id"]) is None:
                db.add(
                    Simulation(
                        simulation_id=sim["simulation_id"],
                        finding_id=sim["finding_id"],
                        department_id=sim["department_id"],
                        strategy=sim["strategy"],
                        projected_weekly_capacity=sim["projected_weekly_capacity"],
                        projected_wait_days=sim["projected_wait_days"],
                        estimated_cost=sim.get("estimated_cost", "low"),
                        feasible=bool(sim.get("feasible", True)),
                        assumptions=sim.get("assumptions", []),
                        inputs={
                            "strategy": sim["strategy"],
                            "scenario_fixture": scenario_id,
                            "is_fixture": True,
                        },
                        outputs={
                            "projected_weekly_capacity": sim["projected_weekly_capacity"],
                            "projected_wait_days": sim["projected_wait_days"],
                        },
                        synthetic=is_synthetic,
                    )
                )
                db.flush()

            if db.get(Intervention, inv["intervention_id"]) is None:
                db.add(
                    Intervention(
                        intervention_id=inv["intervention_id"],
                        simulation_id=inv["simulation_id"],
                        finding_id=inv["finding_id"],
                        department_id=inv["department_id"],
                        task_id=inv["task_id"],
                        status=inv["status"],
                        scenario_id=scenario_id,
                        synthetic=is_synthetic,
                    )
                )
                db.flush()

            if db.get(InstitutionalTask, task["task_id"]) is None:
                db.add(
                    InstitutionalTask(
                        task_id=task["task_id"],
                        intervention_id=task["intervention_id"],
                        finding_id=inv["finding_id"],
                        simulation_id=inv["simulation_id"],
                        department_id=task["department_id"],
                        title=task["title"],
                        status=task["status"],
                        due_date=task["due_date"],
                        external_ticket_number=f"MOCK-SN-{task['task_id'][1:].zfill(4)}",
                        integration_mode="MOCK_SERVICENOW",
                        scenario_id=scenario_id,
                        synthetic=is_synthetic,
                    )
                )
                db.flush()

            if db.get(RecoveryOutcome, rec["outcome_id"]) is None:
                db.add(
                    RecoveryOutcome(
                        outcome_id=rec["outcome_id"],
                        intervention_id=rec["intervention_id"],
                        finding_id=rec["finding_id"],
                        simulation_id=inv["simulation_id"],
                        task_id=task["task_id"],
                        department_id=inv["department_id"],
                        before_wait_days=rec["before_wait_days"],
                        after_wait_days=rec["after_wait_days"],
                        before_abandoned_attempts=rec["before_abandoned_attempts"],
                        after_abandoned_attempts=rec["after_abandoned_attempts"],
                        before_period_start=rec.get("before_period_start"),
                        before_period_end=rec.get("before_period_end"),
                        after_period_start=rec.get("after_period_start"),
                        after_period_end=rec.get("after_period_end"),
                        before_booking_attempts=rec.get("before_booking_attempts"),
                        after_booking_attempts=rec.get("after_booking_attempts"),
                        projected_wait_days=sim["projected_wait_days"],
                        projected_weekly_capacity=sim["projected_weekly_capacity"],
                        scenario_id=scenario_id,
                        synthetic=is_synthetic,
                    )
                )

        if db.get(Simulation, "S005") is None:
            db.add(
                Simulation(
                    simulation_id="S005",
                    finding_id="F001",
                    department_id="D001",
                    strategy="triage_automation",
                    projected_weekly_capacity=130,
                    projected_wait_days=16,
                    estimated_cost="low",
                    feasible=True,
                    assumptions=[
                        "Automated intake routing saves 15 admin hours/week",
                        "Demonstration fixture scenario (isolated from live workflow pipeline)",
                    ],
                    inputs={
                        "strategy": "triage_automation",
                        "recover_admin_hours": 15,
                        "is_fixture": True,
                    },
                    outputs={"projected_weekly_capacity": 130, "projected_wait_days": 16},
                    synthetic=True,
                )
            )
        if db.get(Simulation, "S006") is None:
            db.add(
                Simulation(
                    simulation_id="S006",
                    finding_id="F001",
                    department_id="D001",
                    strategy="hire_clinical_staff",
                    projected_weekly_capacity=180,
                    projected_wait_days=11,
                    estimated_cost="high",
                    feasible=False,
                    assumptions=[
                        "Requires budget exceeding approved institutional cap",
                        "Demonstration fixture scenario (blocked from approval)",
                    ],
                    inputs={
                        "strategy": "hire_clinical_staff",
                        "extra_staff_hours": 40,
                        "is_fixture": True,
                    },
                    outputs={"projected_weekly_capacity": 180, "projected_wait_days": 11},
                    synthetic=True,
                )
            )

        db.commit()

        return {
            "simulations": db.query(Simulation).count(),
            "interventions": db.query(Intervention).count(),
            "tasks": db.query(InstitutionalTask).count(),
            "outcomes": db.query(RecoveryOutcome).count(),
        }


if __name__ == "__main__":
    summary = seed_workflow_scenarios()
    print("BLINDSPOT workflow scenarios seeded:", summary)