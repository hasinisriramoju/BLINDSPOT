"""Canonical synthetic data, migration, and negative-fixture tests."""

import json
from pathlib import Path
import sqlite3
import statistics
import sys
import tempfile
import unittest

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BACKEND_DIR.parent
SEED_DIR = ROOT_DIR / "data" / "seed"
MIGRATIONS_DIR = BACKEND_DIR / "migrations"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.seed import seed_database  # noqa: E402


class CanonicalDataAndContractsTests(unittest.TestCase):
    def test_canonical_seed_metrics_reproduce_accurately(self) -> None:
        uni = json.loads((SEED_DIR / "university.json").read_text(encoding="utf-8"))
        referrals = json.loads((SEED_DIR / "referrals.json").read_text(encoding="utf-8"))
        bookings = json.loads(
            (SEED_DIR / "booking_records.json").read_text(encoding="utf-8")
        )
        capacity = json.loads(
            (SEED_DIR / "service_capacity.json").read_text(encoding="utf-8")
        )
        feedback = json.loads(
            (SEED_DIR / "student_feedback.json").read_text(encoding="utf-8")
        )
        surveys = json.loads(
            (SEED_DIR / "survey_aggregates.json").read_text(encoding="utf-8")
        )
        interventions = json.loads(
            (SEED_DIR / "intervention_options.json").read_text(encoding="utf-8")
        )

        # 12 departments
        self.assertEqual(len(uni["departments"]), 12)

        # +40% referral growth (500 previous -> 700 current)
        prev_refs = [r for r in referrals if r["period"] == "previous"]
        curr_refs = [r for r in referrals if r["period"] == "current"]
        self.assertEqual(len(prev_refs), 500)
        self.assertEqual(len(curr_refs), 700)
        growth = (len(curr_refs) - len(prev_refs)) / len(prev_refs) * 100
        self.assertEqual(growth, 40.0)

        # 21-day median completed first-appointment wait + 240 abandoned + 40 pending
        booked_waits = [b["wait_days"] for b in bookings if b["status"] == "booked"]
        abandoned = [b for b in bookings if b["status"] == "abandoned"]
        pending = [b for b in bookings if b["status"] == "pending"]
        self.assertEqual(len(booked_waits), 420)
        self.assertEqual(statistics.median(booked_waits), 21)
        self.assertEqual(len(abandoned), 240)
        self.assertEqual(len(pending), 40)

        # D001 capacity (100 slots/week, 50 productive hrs, 40 admin hrs, 300 backlog)
        d001_cap = [c for c in capacity if c["department_id"] == "D001"]
        self.assertEqual(len(d001_cap), 4)
        self.assertTrue(all(c["weekly_capacity"] == 100 for c in d001_cap))
        self.assertTrue(all(c["productive_hours"] == 50 for c in d001_cap))
        self.assertTrue(all(c["administrative_hours"] == 40 for c in d001_cap))
        self.assertTrue(all(c["backlog_requests"] == 300 for c in d001_cap))

        # Recoverable admin hours from intervention_options.json
        redistribute = next(
            i for i in interventions if i["strategy"] == "redistribute_workload"
        )
        self.assertEqual(redistribute["recover_admin_hours"], 20)

        # Anonymous feedback & survey cohort kept strictly separate
        self.assertEqual(len(feedback), 180)
        self.assertEqual(len(surveys), 12)
        for row in surveys:
            self.assertLessEqual(0, row["received_support"])
            self.assertLessEqual(row["received_support"], row["requested_support"])
            self.assertLessEqual(row["requested_support"], row["needed_support"])
            self.assertLessEqual(row["needed_support"], row["responses"])
            self.assertLessEqual(row["responses"], row["invited"])
            self.assertEqual(
                row["reported_unmet_need"],
                row["needed_support"] - row["received_support"],
            )

        d001_survey = next(s for s in surveys if s["department_id"] == "D001")
        self.assertEqual(d001_survey["invited"], 400)
        self.assertEqual(d001_survey["responses"], 72)
        self.assertEqual(d001_survey["needed_support"], 60)
        self.assertEqual(d001_survey["requested_support"], 20)
        self.assertEqual(d001_survey["received_support"], 11)
        self.assertEqual(d001_survey["reported_unmet_need"], 49)
        self.assertNotIn("student_id", feedback[0])
        self.assertIsNone(uni["baseline"]["unknown_demand"])

    def test_sql_migrations_and_idempotent_seeding(self) -> None:
        # Verify raw SQL migrations execute in order on an isolated SQLite DB
        conn = sqlite3.connect(":memory:")
        conn.execute("PRAGMA foreign_keys=ON")
        for sql_file in sorted(MIGRATIONS_DIR.glob("*.sql")):
            conn.executescript(sql_file.read_text(encoding="utf-8"))
        tables = {
            row[0]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        self.assertTrue(
            {"departments", "universities", "referrals", "metric_snapshots"}.issubset(
                tables
            )
        )
        conn.close()

        # Verify SQLAlchemy idempotent seed_database on isolated temp DB
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "test_seed.db"
            test_engine = create_engine(f"sqlite:///{db_path}")

            @event.listens_for(test_engine, "connect")
            def enable_fk(connection, _record):
                cursor = connection.cursor()
                cursor.execute("PRAGMA foreign_keys=ON")
                cursor.close()

            TestSession = sessionmaker(
                autocommit=False, autoflush=False, bind=test_engine
            )
            first = seed_database(session_factory=TestSession, db_engine=test_engine)
            second = seed_database(session_factory=TestSession, db_engine=test_engine)
            self.assertEqual(first, {"departments": 12, "referrals": 1200})
            self.assertEqual(second, {"departments": 12, "referrals": 1200})
            test_engine.dispose()

    def test_negative_fixtures_present_and_isolated(self) -> None:
        neg = json.loads(
            (SEED_DIR / "fixtures" / "platform_negative_cases.json").read_text(
                encoding="utf-8"
            )
        )
        self.assertTrue(neg["synthetic"])
        self.assertTrue(neg["isolated_from_live_runtime"])
        self.assertEqual(len(neg["cases"]), 13)


if __name__ == "__main__":
    unittest.main()
