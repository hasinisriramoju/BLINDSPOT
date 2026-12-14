"""Comprehensive Phase 03 backend integration and functional test suite.

Exercises the complete FastAPI ASGI HTTP stack (routing, dependency injection,
auth/scope enforcement, Pydantic validation, exception handlers) backed by an
isolated temporary SQLite database without altering `backend/blindspot.db`.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import date, datetime, timezone
import json
from pathlib import Path
import sys
import tempfile
from typing import Any
import unittest
from unittest.mock import MagicMock, patch

import anyio
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.auth import LeadershipUser, create_access_token  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
import app.models  # noqa: E402,F401
from app.main import app  # noqa: E402
from app.models.workflow import InstitutionalTask, Intervention, RecoveryOutcome  # noqa: E402
from app.modules.demand.router import reset_feedback_rate_limiter  # noqa: E402
from app.modules.simulator.models import Simulation  # noqa: E402
from app.seed_workflow import seed_workflow_scenarios  # noqa: E402


async def _asgi_request(
    method: str,
    path: str,
    *,
    query: str = "",
    headers: dict[str, str] | None = None,
    json_body: Any = None,
    client_host: str = "127.0.0.10",
) -> tuple[int, dict[str, Any] | list[Any] | str]:
    """Invoke the real FastAPI ASGI app with full HTTP middleware and validation."""
    raw_headers: list[tuple[bytes, bytes]] = []
    if json_body is not None:
        body_bytes = json.dumps(json_body).encode("utf-8")
        raw_headers.append((b"content-type", b"application/json"))
    else:
        body_bytes = b""

    for k, v in (headers or {}).items():
        raw_headers.append((k.lower().encode("ascii"), v.encode("utf-8")))

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "scheme": "http",
        "path": path,
        "raw_path": path.encode("ascii"),
        "query_string": query.encode("utf-8"),
        "root_path": "",
        "headers": raw_headers,
        "client": (client_host, 54321),
        "server": ("testserver", 80),
    }

    sent_body = False
    response_status = 500
    response_chunks: list[bytes] = []

    async def receive():
        nonlocal sent_body
        if not sent_body:
            sent_body = True
            return {"type": "http.request", "body": body_bytes, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        nonlocal response_status
        if message["type"] == "http.response.start":
            response_status = int(message["status"])
        elif message["type"] == "http.response.body":
            response_chunks.append(message.get("body", b""))

    await app(scope, receive, send)
    text = b"".join(response_chunks).decode("utf-8")
    try:
        return response_status, json.loads(text)
    except ValueError:
        return response_status, text


def request_api(
    method: str,
    path: str,
    *,
    query: str = "",
    headers: dict[str, str] | None = None,
    json_body: Any = None,
    client_host: str = "127.0.0.10",
) -> tuple[int, Any]:
    return anyio.run(
        lambda: _asgi_request(
            method,
            path,
            query=query,
            headers=headers,
            json_body=json_body,
            client_host=client_host,
        )
    )


class Phase03BackendIntegrationTests(unittest.TestCase):
    """End-to-end functional integration tests on an isolated temporary SQLite DB."""

    def setUp(self) -> None:
        reset_feedback_rate_limiter()
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "phase3_test.db"
        self.test_engine = create_engine(
            f"sqlite:///{self.db_path}",
            connect_args={"check_same_thread": False},
        )

        @event.listens_for(self.test_engine, "connect")
        def _fk_on(conn, _record):
            cur = conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")
            cur.close()

        self.TestSession = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=self.test_engine,
        )
        Base.metadata.create_all(bind=self.test_engine)
        seed_workflow_scenarios(
            session_factory=self.TestSession,
            db_engine=self.test_engine,
        )

        def override_get_db():
            db = self.TestSession()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.test_engine.dispose()
        self.tmpdir.cleanup()

    def test_single_simulations_table_and_idempotent_seeding(self) -> None:
        sim_tables = [t for t in Base.metadata.tables if t == "simulations"]
        self.assertEqual(sim_tables, ["simulations"])
        # Re-running workflow seeder is idempotent and preserves custom live rows
        with self.TestSession() as db:
            db.add(
                Simulation(
                    simulation_id="S-custom-keep",
                    finding_id="F001",
                    department_id="D001",
                    strategy="redistribute_workload",
                    projected_weekly_capacity=140,
                    projected_wait_days=15,
                    estimated_cost="low",
                    feasible=False,
                    assumptions=["keep me"],
                    inputs={"strategy": "redistribute_workload", "is_fixture": False},
                    outputs={},
                    synthetic=True,
                )
            )
            db.commit()

        second = seed_workflow_scenarios(
            session_factory=self.TestSession,
            db_engine=self.test_engine,
        )
        self.assertEqual(second["simulations"], 7)  # 6 fixtures + 1 user simulation
        with self.TestSession() as db:
            self.assertIsNotNone(db.get(Simulation, "S-custom-keep"))

    def test_human_effort_and_four_scenario_simulator_calculations(self) -> None:
        status, effort = request_api("GET", "/api/human-effort/D001")
        self.assertEqual(status, 200)
        self.assertEqual(effort["department_id"], "D001")
        self.assertEqual(effort["weekly_capacity"], 100)
        self.assertEqual(effort["administrative_hours"], 40)
        self.assertEqual(effort["recoverable_hours"], 20)
        self.assertEqual(effort["potential_additional_slots"], 40)

        status_missing, _ = request_api("GET", "/api/human-effort/D099")
        self.assertEqual(status_missing, 404)

        status_cap, cap_list = request_api("GET", "/api/capacity")
        self.assertEqual(status_cap, 200)
        self.assertEqual(len(cap_list), 12)

        status_cmp, cmp_data = request_api(
            "POST",
            "/api/simulator/compare",
            json_body={
                "department_id": "D001",
                "strategy": "redistribute_workload",
                "weekly_demand": 120,
                "recovered_demand": 20,
                "weeks": 4,
            },
        )
        self.assertEqual(status_cmp, 200)
        self.assertTrue(cmp_data["intervention_within_budget"])
        by_name = {row["scenario"]: row for row in cmp_data["scenarios"]}
        self.assertEqual(
            set(by_name.keys()),
            {"do_nothing", "recover_demand_only", "increase_capacity_only", "combined"},
        )
        # Initial backlog 300: do_nothing adds +20/wk = 380; increase_capacity_only subtracts 20/wk = 220
        self.assertEqual(by_name["do_nothing"]["projected_backlog"], 380)
        self.assertEqual(by_name["recover_demand_only"]["projected_backlog"], 400)
        self.assertEqual(by_name["increase_capacity_only"]["projected_backlog"], 220)
        self.assertEqual(by_name["combined"]["projected_backlog"], 240)

    def test_canonical_finding_and_department_validation(self) -> None:
        # Unknown finding rejected 404
        st, _ = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F999",
                "department_id": "D001",
                "strategy": "redistribute_workload",
                "scenario": "increase_capacity_only",
                "weekly_demand": 120,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        self.assertEqual(st, 404)

        # Finding F001 does not belong to D002 -> rejected 409 without fabricating
        st_mismatch, err_mismatch = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F001",
                "department_id": "D002",
                "strategy": "redistribute_workload",
                "scenario": "increase_capacity_only",
                "weekly_demand": 60,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        self.assertEqual(st_mismatch, 409)
        self.assertIn("D001", err_mismatch["detail"])

        st_d2_findings, d2_findings = request_api(
            "GET", "/api/simulator/findings", query="department_id=D002"
        )
        self.assertEqual(st_d2_findings, 200)
        self.assertEqual(d2_findings, [])

        st_dash_d2, dash_d2 = request_api(
            "GET", "/api/dashboard", query="department_id=D002"
        )
        self.assertEqual(st_dash_d2, 200)
        self.assertEqual(dash_d2["priority_findings"], [])

        st_detail_d2, _ = request_api(
            "GET", "/api/findings/F001", query="department_id=D002"
        )
        self.assertEqual(st_detail_d2, 409)

    def test_operational_verification_and_infeasible_guards(self) -> None:
        # 1. Over-budget hire_additional_staff stays infeasible even if verify is requested
        st, over_budget = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F001",
                "department_id": "D001",
                "strategy": "hire_additional_staff",
                "scenario": "increase_capacity_only",
                "weekly_demand": 120,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        self.assertEqual(st, 200)
        self.assertFalse(over_budget["operationally_verified"])
        self.assertFalse(over_budget["feasible"])
        self.assertFalse(over_budget["within_budget"])

        st_v_budget, v_budget = request_api(
            "POST",
            f"/api/simulations/{over_budget['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": True,
                "confirm_assumptions": True,
                "verification_notes": "Attempted verify for over-budget staffing.",
            },
        )
        self.assertEqual(st_v_budget, 400)
        self.assertIn("budget", v_budget["detail"].lower())

        # Approval still rejected for infeasible simulation
        st_app_budget, _ = request_api(
            "POST",
            "/api/interventions/approve",
            json_body={"simulation_id": over_budget["simulation_id"]},
        )
        self.assertEqual(st_app_budget, 400)

        # 2. Combined scenario with unknown recovery costs cannot become feasible
        st_c, combined = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F001",
                "department_id": "D001",
                "strategy": "redistribute_workload",
                "scenario": "combined",
                "weekly_demand": 120,
                "recovered_demand": 20,
                "weeks": 4,
            },
        )
        self.assertEqual(st_c, 200)
        self.assertTrue(combined["recovery_cost_unknown"])
        st_vc, vc = request_api(
            "POST",
            f"/api/simulations/{combined['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": True,
                "confirm_assumptions": True,
                "verification_notes": "Check unknown recovery costs.",
            },
        )
        self.assertEqual(st_vc, 400)
        self.assertIn("unknown", vc["detail"].lower())

        # 3. Consistency check catches tampered inputs/outputs mismatch
        st_ok, cap_sim = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F001",
                "department_id": "D001",
                "strategy": "redistribute_workload",
                "scenario": "increase_capacity_only",
                "weekly_demand": 120,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        self.assertEqual(st_ok, 200)
        st_mismatch, _ = request_api(
            "POST",
            f"/api/simulations/{cap_sim['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": True,
                "confirm_assumptions": True,
                "verification_notes": "Checking expected projection match.",
                "expected_weekly_capacity": 999,
            },
        )
        self.assertEqual(st_mismatch, 409)

        # Confirmation checkboxes must both be True
        st_unconf, _ = request_api(
            "POST",
            f"/api/simulations/{cap_sim['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": False,
                "confirm_assumptions": True,
                "verification_notes": "Missing prerequisite signoff.",
            },
        )
        self.assertEqual(st_unconf, 400)

        # Unverified simulation rejected from approval
        st_unver_app, err_unver = request_api(
            "POST",
            "/api/interventions/approve",
            json_body={"simulation_id": cap_sim["simulation_id"]},
        )
        self.assertEqual(st_unver_app, 400)
        self.assertIn("verification", err_unver["detail"].lower())

    def test_end_to_end_journey_from_finding_to_verified_outcome_and_duplicate_guard(self) -> None:
        # Step 1: Resolve canonical finding
        st_find, findings = request_api("GET", "/api/simulator/findings", query="department_id=D001")
        self.assertEqual(st_find, 200)
        f001 = next(f for f in findings if f["finding_id"] == "F001")
        self.assertEqual(f001["department_id"], "D001")
        self.assertIn("E001", f001["evidence_ids"])

        # Step 2: Create simulation (initially unverified -> feasible=False)
        st_sim, sim = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": f001["finding_id"],
                "department_id": "D001",
                "strategy": "redistribute_workload",
                "scenario": "increase_capacity_only",
                "weekly_demand": 120,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        self.assertEqual(st_sim, 200)
        self.assertFalse(sim["operationally_verified"])
        self.assertFalse(sim["feasible"])
        self.assertEqual(sim["projected_weekly_capacity"], 140)
        self.assertEqual(sim["projected_backlog"], 220)

        # Step 3: Explicit human-in-the-loop operational verification
        st_ver, verified = request_api(
            "POST",
            f"/api/simulations/{sim['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": True,
                "confirm_assumptions": True,
                "verification_notes": "Counselling lead confirmed 20 admin hrs/wk reallocation within INR 0 cap.",
                "expected_strategy": "redistribute_workload",
                "expected_scenario": "increase_capacity_only",
                "expected_weekly_capacity": 140,
                "expected_projected_backlog": 220,
            },
        )
        self.assertEqual(st_ver, 200)
        self.assertTrue(verified["operationally_verified"])
        self.assertTrue(verified["feasible"])
        self.assertTrue(verified["within_budget"])
        self.assertEqual(verified["operational_review"]["reviewed_by"], "U-DIR-001")

        # Step 4: Approve & implement on 2026-12-10 (immediately after 2026-11-10..2026-12-09 baseline)
        # under a controlled test clock so baseline evidence dates remain untouched.
        impl_clock = lambda: datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=impl_clock):
            st_app1, approved = request_api(
                "POST",
                "/api/interventions/approve",
                json_body={
                    "simulation_id": sim["simulation_id"],
                    "due_date": "2026-12-17",
                    "approval_notes": "Approved for immediate December triage reallocation.",
                },
            )
            self.assertEqual(st_app1, 200)
            self.assertFalse(approved["duplicate_prevented"])
            self.assertEqual(approved["finding_id"], "F001")
            self.assertEqual(approved["department_id"], "D001")
            self.assertEqual(approved["simulation_id"], sim["simulation_id"])
            self.assertEqual(approved["integration_mode"], "MOCK_SERVICENOW")

            # Duplicate approval does not create a second task or outcome
            st_app2, dup = request_api(
                "POST",
                "/api/interventions/approve",
                json_body={"simulation_id": sim["simulation_id"]},
            )
            self.assertEqual(st_app2, 200)
            self.assertTrue(dup["duplicate_prevented"])
            self.assertEqual(dup["task_id"], approved["task_id"])
            with self.TestSession() as db:
                live_tasks = db.scalars(
                    select(InstitutionalTask).where(
                        InstitutionalTask.simulation_id == sim["simulation_id"]
                    )
                ).all()
                self.assertEqual(len(live_tasks), 1)

            # Step 5: Complete institutional task -> outcome remains pending until observations arrive
            st_patch, patched_task = request_api(
                "PATCH",
                f"/api/tasks/{approved['task_id']}",
                json_body={"status": "completed"},
            )
            self.assertEqual(st_patch, 200)
            self.assertEqual(patched_task["status"], "completed")

            st_rec1, live_outcomes_before = request_api(
                "GET", "/api/recovery", query="include_fixtures=false"
            )
            self.assertEqual(st_rec1, 200)
            created_outcome = next(
                o for o in live_outcomes_before if o["outcome_id"] == approved["outcome_id"]
            )
            self.assertEqual(created_outcome["verification_status"], "pending")
            self.assertEqual(created_outcome["before_wait_days"], 21)
            self.assertEqual(created_outcome["before_booking_attempts"], 700)
            self.assertEqual(created_outcome["before_period"], "2026-11-10 to 2026-12-09")
            self.assertTrue(created_outcome["baseline_valid"])
            self.assertEqual(created_outcome["implementation_date"], "2026-12-10")

        # Step 6a: Mid-window check on 2026-12-20 before 30-day window (2026-12-11..2027-01-09) completes
        mid_clock = lambda: datetime(2026, 12, 20, 9, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=mid_clock):
            st_mid, res_mid = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Early mid-window reading cannot certify completion yet.",
                    "trigger_reassessment": False,
                    "after_wait_days": 13,
                    "after_abandoned_attempts": 110,
                    "after_booking_attempts": 700,
                    "after_period_start": "2026-12-11",
                    "after_period_end": "2027-01-09",
                },
            )
            self.assertEqual(st_mid, 200)
            self.assertTrue(res_mid["period_is_future"])
            self.assertFalse(res_mid["observation_complete"])
            self.assertNotEqual(res_mid["verification_status"], "improved")
            self.assertEqual(res_mid["verification_status"], "review_required")

        # Step 6b: Controlled clock advances to 2027-01-10 after 30-day window finishes -> improved!
        completed_clock = lambda: datetime(2027, 1, 10, 9, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=completed_clock):
            st_rec_done, done_list = request_api(
                "GET", "/api/recovery", query="include_fixtures=false"
            )
            self.assertEqual(st_rec_done, 200)
            verified_outcome = next(
                o for o in done_list if o["outcome_id"] == approved["outcome_id"]
            )
            self.assertEqual(verified_outcome["verification_status"], "improved")
            self.assertTrue(verified_outcome["period_comparable"])
            self.assertTrue(verified_outcome["observation_complete"])
            self.assertFalse(verified_outcome["period_is_future"])

            # Command Center reflects ONLY non-fixture operational records
            st_dash, dash = request_api("GET", "/api/dashboard", query="department_id=D001")
            self.assertEqual(st_dash, 200)
            self.assertEqual(dash["action_summaries"]["total_tasks"], 1)
            self.assertEqual(dash["action_summaries"]["completed_tasks"], 1)
            self.assertEqual(dash["outcome_summaries"]["total_outcomes"], 1)
            self.assertEqual(dash["outcome_summaries"]["improved_count"], 1)

    def test_fixture_isolation_across_endpoints(self) -> None:
        # Pre-seeded fixtures S001-S006 must be excluded from live simulations list by default
        st_sims, live_sims = request_api("GET", "/api/simulations")
        self.assertEqual(st_sims, 200)
        self.assertEqual(live_sims, [])

        # Including fixtures explicitly returns S001-S006 clearly tagged as fixtures
        st_all_sims, all_sims = request_api("GET", "/api/simulations", query="include_fixtures=true")
        self.assertEqual(st_all_sims, 200)
        self.assertEqual(len(all_sims), 6)
        self.assertTrue(all(s["is_fixture"] for s in all_sims))

        # Every S001-S006 fixture must be blocked from live approval pipeline
        for fid in ("S001", "S002", "S003", "S004", "S005", "S006"):
            st_app, _ = request_api(
                "POST",
                "/api/interventions/approve",
                json_body={"simulation_id": fid},
            )
            self.assertEqual(st_app, 400, f"Fixture {fid} should not be approvable")

        # Dashboard totals exclude CASE01-CASE04 fixture tasks and outcomes
        st_dash, dash = request_api("GET", "/api/dashboard", query="department_id=D001")
        self.assertEqual(st_dash, 200)
        self.assertEqual(dash["simulations"], [])
        self.assertEqual(dash["action_summaries"]["total_tasks"], 0)
        self.assertEqual(dash["outcome_summaries"]["total_outcomes"], 0)

        # Independent CASE01-CASE04 fixtures remain verifiable explicitly in recovery
        st_rec, fixture_outcomes = request_api("GET", "/api/recovery")
        self.assertEqual(st_rec, 200)
        statuses = {o["scenario_id"]: o["verification_status"] for o in fixture_outcomes}
        self.assertEqual(
            statuses,
            {
                "CASE01": "improved",
                "CASE02": "no_improvement",
                "CASE03": "worsened",
                "CASE04": "pending",
            },
        )
        self.assertTrue(all(o["is_fixture"] for o in fixture_outcomes))

    def test_recovery_validation_denominators_negative_values_and_future_periods(self) -> None:
        # Create, verify, approve, and complete on 2026-12-10 using controlled clock
        _, sim = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F001",
                "department_id": "D001",
                "strategy": "reduce_paperwork",
                "scenario": "increase_capacity_only",
                "weekly_demand": 110,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        request_api(
            "POST",
            f"/api/simulations/{sim['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": True,
                "confirm_assumptions": True,
                "verification_notes": "Verified paperwork reduction assumptions.",
            },
        )
        impl_clock = lambda: datetime(2026, 12, 10, 10, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=impl_clock):
            _, approved = request_api(
                "POST",
                "/api/interventions/approve",
                json_body={"simulation_id": sim["simulation_id"]},
            )
            # Observations rejected while institutional task is still pending
            st_pre_task, _ = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Attempt before task completion",
                    "after_wait_days": 14,
                    "after_abandoned_attempts": 120,
                    "after_booking_attempts": 700,
                    "after_period_start": "2026-12-11",
                    "after_period_end": "2027-01-09",
                },
            )
            self.assertEqual(st_pre_task, 400)
            request_api("PATCH", f"/api/tasks/{approved['task_id']}", json_body={"status": "completed"})

        # Evaluation at 2027-01-12 so post-implementation window 2026-12-11..2027-01-09 is completed
        eval_clock = lambda: datetime(2027, 1, 12, 10, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=eval_clock):
            # Reject negative wait days, negative abandoned, inconsistent counts
            st_neg, _ = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={"review_notes": "Negative test", "after_wait_days": -2},
            )
            self.assertEqual(st_neg, 400)

            st_gt, _ = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Inconsistent counts",
                    "after_abandoned_attempts": 150,
                    "after_booking_attempts": 100,
                },
            )
            self.assertEqual(st_gt, 400)

            # Missing after_booking_attempts must NOT silently copy baseline denominator (700)
            st_no_denom, res_no_denom = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Submitted without denominator",
                    "after_wait_days": 14,
                    "after_abandoned_attempts": 120,
                    "after_period_start": "2026-12-11",
                    "after_period_end": "2027-01-09",
                },
            )
            self.assertEqual(st_no_denom, 200)
            self.assertIsNone(res_no_denom["after_booking_attempts"])
            self.assertEqual(res_no_denom["verification_status"], "review_required")

            # Unequal windows cannot be declared improved
            st_unequal, res_unequal = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Only 10-day window vs 30-day baseline",
                    "after_wait_days": 10,
                    "after_abandoned_attempts": 80,
                    "after_booking_attempts": 700,
                    "after_period_start": "2026-12-11",
                    "after_period_end": "2026-12-20",
                },
            )
            self.assertEqual(st_unequal, 200)
            self.assertFalse(res_unequal["period_comparable"])
            self.assertEqual(res_unequal["verification_status"], "review_required")

            # Future observation window relative to eval_clock must NEVER be declared improved
            st_future, res_future = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Future window test",
                    "after_wait_days": 10,
                    "after_abandoned_attempts": 80,
                    "after_booking_attempts": 700,
                    "after_period_start": "2027-01-15",
                    "after_period_end": "2027-02-13",
                },
            )
            self.assertEqual(st_future, 200)
            self.assertTrue(res_future["period_comparable"])
            self.assertTrue(res_future["period_is_future"])
            self.assertEqual(res_future["verification_status"], "review_required")

    def test_recovery_timeline_integrity_and_privacy_reconstruction_guards(self) -> None:
        # Approve & implement on 2026-12-12 under controlled clock
        _, sim = request_api(
            "POST",
            "/api/simulate",
            json_body={
                "finding_id": "F001",
                "department_id": "D001",
                "strategy": "redistribute_workload",
                "scenario": "increase_capacity_only",
                "weekly_demand": 115,
                "recovered_demand": 0,
                "weeks": 4,
            },
        )
        request_api(
            "POST",
            f"/api/simulations/{sim['simulation_id']}/verify",
            json_body={
                "confirm_prerequisites": True,
                "confirm_assumptions": True,
                "verification_notes": "Verified timeline integrity test simulation.",
            },
        )
        impl_clock = lambda: datetime(2026, 12, 12, 9, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=impl_clock):
            _, approved = request_api(
                "POST",
                "/api/interventions/approve",
                json_body={"simulation_id": sim["simulation_id"]},
            )
            request_api("PATCH", f"/api/tasks/{approved['task_id']}", json_body={"status": "completed"})

        # 1. Reject observation period starting BEFORE or ON documented implementation (2026-12-12)
        later_clock = lambda: datetime(2027, 1, 20, 9, 0, tzinfo=timezone.utc)
        with patch("app.modules.workflow.engine.utc_now", side_effect=later_clock):
            st_predate, err_predate = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Attempted pre-implementation observation start",
                    "after_wait_days": 12,
                    "after_abandoned_attempts": 100,
                    "after_booking_attempts": 700,
                    "after_period_start": "2026-12-10",
                    "after_period_end": "2027-01-08",
                },
            )
            self.assertEqual(st_predate, 400)
            self.assertIn("implementation", err_predate["detail"].lower())

            # 2. Baseline period altered without matching department evidence cannot verify as improved
            with self.TestSession() as db:
                row = db.get(RecoveryOutcome, approved["outcome_id"])
                row.before_period_start = "2026-10-12"
                row.before_period_end = "2026-11-10"
                db.commit()

            st_bad_base, err_base = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Attempt with mismatched baseline dates",
                    "after_wait_days": 12,
                    "after_abandoned_attempts": 100,
                    "after_booking_attempts": 700,
                    "after_period_start": "2026-12-13",
                    "after_period_end": "2027-01-11",
                },
            )
            self.assertEqual(st_bad_base, 400)
            self.assertIn("evidence", err_base["detail"].lower())

            # Restore canonical baseline -> valid post-implementation observation verifies cleanly
            with self.TestSession() as db:
                row = db.get(RecoveryOutcome, approved["outcome_id"])
                row.before_period_start = "2026-11-10"
                row.before_period_end = "2026-12-09"
                db.commit()

            st_ok, res_ok = request_api(
                "POST",
                f"/api/recovery/{approved['outcome_id']}/reassess",
                json_body={
                    "review_notes": "Chronologically consistent 30-day post-implementation window.",
                    "trigger_reassessment": False,
                    "after_wait_days": 13,
                    "after_abandoned_attempts": 105,
                    "after_booking_attempts": 700,
                    "after_period_start": "2026-12-13",
                    "after_period_end": "2027-01-11",
                },
            )
            self.assertEqual(st_ok, 200)
            self.assertEqual(res_ok["verification_status"], "improved")
            self.assertTrue(res_ok["observation_complete"])

            # 2b. Unrelated task due_date update after completion must NOT shift implementation_date
            st_re_patch, _ = request_api(
                "PATCH",
                f"/api/tasks/{approved['task_id']}",
                json_body={"status": "completed", "due_date": "2027-01-25"},
            )
            self.assertEqual(st_re_patch, 200)
            _, rec_after_patch = request_api(
                "GET", "/api/recovery", query="include_fixtures=false"
            )
            stable_outcome = next(
                o for o in rec_after_patch if o["outcome_id"] == approved["outcome_id"]
            )
            self.assertEqual(stable_outcome["implementation_date"], "2026-12-12")

        # 3. Small-group counts (<10) cannot be reconstructed via D009 dashboard summaries or access-metrics
        st_dash_d9, dash_d9 = request_api("GET", "/api/dashboard", query="department_id=D009")
        self.assertEqual(st_dash_d9, 200)
        d009_summary = next(d for d in dash_d9["department_summaries"] if d["department_id"] == "D009")
        self.assertTrue(d009_summary["privacy_suppressed"])
        self.assertIsNone(d009_summary["reported_unmet_need"])

        st_acc_d9, acc_d9 = request_api("GET", "/api/demand/access-metrics", query="department_id=D009")
        self.assertEqual(st_acc_d9, 200)
        self.assertTrue(acc_d9["survey"]["suppressed"])
        self.assertIsNone(acc_d9["survey"]["reported_unmet_need"])
        self.assertIsNone(acc_d9["survey"]["unmet_share_of_respondents_pct"])
        self.assertIsNone(acc_d9["coverage"])

    def test_public_feedback_privacy_pii_suppression_and_rate_limit(self) -> None:
        strict = replace(settings, auth_required=True)
        with patch("app.core.auth.settings", strict):
            # PII rejected on backend even without auth
            for bad_msg in (
                "Email me at student@university.edu",
                "Call me on +1 555-234-5678",
                "My student ID: STU12345 caused delays",
            ):
                st_pii, _ = request_api(
                    "POST",
                    "/api/feedback",
                    json_body={
                        "department_id": "D001",
                        "category": "schedule",
                        "message": bad_msg,
                    },
                )
                self.assertEqual(st_pii, 422)

            # Valid anonymous submissions work publicly
            for idx in range(3):
                st_ok, body = request_api(
                    "POST",
                    "/api/feedback",
                    json_body={
                        "department_id": "D001",
                        "category": "schedule",
                        "message": f"Evening appointment slots were full during finals week batch {idx}.",
                    },
                )
                self.assertEqual(st_ok, 201)
                self.assertEqual(body["status"], "accepted")

            # Duplicate exact message in burst rejected 429
            st_dup, _ = request_api(
                "POST",
                "/api/feedback",
                json_body={
                    "department_id": "D001",
                    "category": "schedule",
                    "message": "Evening appointment slots were full during finals week batch 0.",
                },
            )
            self.assertEqual(st_dup, 429)

            # Burst exceeding rate limit rejected 429
            for idx in range(3, 10):
                st_fill, _ = request_api(
                    "POST",
                    "/api/feedback",
                    json_body={
                        "department_id": "D001",
                        "category": "privacy",
                        "message": f"Prefer private waiting area check-in process number {idx}.",
                    },
                )
                self.assertEqual(st_fill, 201)
            st_burst, _ = request_api(
                "POST",
                "/api/feedback",
                json_body={
                    "department_id": "D001",
                    "category": "privacy",
                    "message": "11th rapid submission should be rate-limited cleanly.",
                },
            )
            self.assertEqual(st_burst, 429)

        # Leadership analytics withhold live total when any group (< 10) is suppressed
        reset_feedback_rate_limiter()
        with self.TestSession() as db:
            from app.modules.demand.models import SubmittedFeedback

            # 12 schedule + 3 privacy = hidden_groups 1; total MUST be withheld (None)
            db.query(SubmittedFeedback).delete()
            for i in range(12):
                db.add(SubmittedFeedback(department_id="D001", category="schedule", message=f"sched-{i}"))
            for i in range(3):
                db.add(SubmittedFeedback(department_id="D001", category="privacy", message=f"priv-{i}"))
            db.commit()

        st_sum, summary = request_api("GET", "/api/demand/feedback-summary")
        self.assertEqual(st_sum, 200)
        self.assertEqual(summary["live"]["hidden_groups"], 1)
        self.assertTrue(summary["live"]["total_suppressed"])
        self.assertIsNone(summary["live"]["total"])
        # Raw messages never leak in response JSON
        serialized = json.dumps(summary)
        self.assertNotIn("priv-0", serialized)
        self.assertNotIn("sched-0", serialized)

    def test_auth_university_scope_and_mocked_servicenow_dispatch(self) -> None:
        strict = replace(settings, auth_required=True)
        with patch("app.core.auth.settings", strict):
            # Unauthenticated calls blocked across protected modules
            for method, path in (
                ("GET", "/api/dashboard"),
                ("GET", "/api/demand/findings"),
                ("GET", "/api/human-effort"),
                ("GET", "/api/simulator/findings"),
                ("GET", "/api/simulations"),
                ("GET", "/api/tasks"),
                ("GET", "/api/recovery"),
                ("GET", "/api/workflow/integration-status"),
            ):
                st, _ = request_api(method, path)
                self.assertEqual(st, 401, f"{method} {path} must require auth")

            # Cross-university user rejected 403
            other_uni_user = LeadershipUser(
                user_id="U-EXT-01",
                name="External Director",
                role="director_of_wellbeing",
                university_id="UNI999",
                auth_mode="demo",
            )
            bad_token = create_access_token(other_uni_user)
            auth_bad = {"Authorization": f"Bearer {bad_token}"}
            for path in ("/api/dashboard", "/api/human-effort", "/api/simulations", "/api/tasks"):
                st_403, _ = request_api("GET", path, headers=auth_bad)
                self.assertEqual(st_403, 403, f"{path} must block UNI999 token")

            # Valid UNI001 token attempting ?university_id=UNI999 rejected 403
            ok_user = LeadershipUser(
                user_id="U-DIR-001",
                name="Director of Student Wellbeing",
                role="director_of_wellbeing",
                university_id="UNI001",
                auth_mode="demo",
            )
            ok_token = create_access_token(ok_user)
            auth_ok = {"Authorization": f"Bearer {ok_token}"}
            st_scope, _ = request_api(
                "GET", "/api/tasks", query="university_id=UNI999", headers=auth_ok
            )
            self.assertEqual(st_scope, 403)

            # ServiceNow status never leaks secrets
            st_sn, sn_status = request_api(
                "GET", "/api/workflow/integration-status", headers=auth_ok
            )
            self.assertEqual(st_sn, 200)
            self.assertEqual(sn_status["integration_mode"], "MOCK_SERVICENOW")
            self.assertFalse(sn_status["credentials_exposed"])

            # Mocked live ServiceNow dispatch returns SERVICENOW_LIVE without outbound HTTP
            _, sim = request_api(
                "POST",
                "/api/simulate",
                headers=auth_ok,
                json_body={
                    "finding_id": "F001",
                    "department_id": "D001",
                    "strategy": "redistribute_workload",
                    "scenario": "increase_capacity_only",
                    "weekly_demand": 115,
                    "recovered_demand": 0,
                    "weeks": 4,
                },
            )
            request_api(
                "POST",
                f"/api/simulations/{sim['simulation_id']}/verify",
                headers=auth_ok,
                json_body={
                    "confirm_prerequisites": True,
                    "confirm_assumptions": True,
                    "verification_notes": "Verified before mocked ServiceNow dispatch.",
                },
            )
            mock_resp = MagicMock()
            mock_resp.status = 201
            mock_resp.read.return_value = json.dumps({"result": {"number": "TASK0099123"}}).encode("utf-8")
            mock_resp.__enter__.return_value = mock_resp
            mock_opener = MagicMock()
            mock_opener.open.return_value = mock_resp

            with (
                patch.dict(
                    "os.environ",
                    {
                        "SERVICENOW_INSTANCE_URL": "https://mock.service-now.test",
                        "SERVICENOW_USERNAME": "mock_user",
                        "SERVICENOW_PASSWORD": "mock_password",
                    },
                ),
                patch("urllib.request.build_opener", return_value=mock_opener),
            ):
                st_live_sn, live_approved = request_api(
                    "POST",
                    "/api/interventions/approve",
                    headers=auth_ok,
                    json_body={"simulation_id": sim["simulation_id"]},
                )
            self.assertEqual(st_live_sn, 200)
            self.assertEqual(live_approved["integration_mode"], "SERVICENOW_LIVE")
            self.assertEqual(live_approved["external_ticket_number"], "TASK0099123")
            mock_opener.open.assert_called_once()


if __name__ == "__main__":
    unittest.main()
