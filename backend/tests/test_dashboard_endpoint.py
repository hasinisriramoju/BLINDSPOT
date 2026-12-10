"""Integration tests for Module 01 GET /api/dashboard endpoint."""

from dataclasses import replace
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from fastapi import HTTPException

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.auth import DEMO_DIRECTOR, get_leadership_user  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.modules.dashboard.router import get_dashboard  # noqa: E402


class DashboardEndpointTests(unittest.TestCase):
    def test_default_dashboard_returns_canonical_seed_metrics(self) -> None:
        with SessionLocal() as db:
            res = get_dashboard(
                department_id="D001",
                start_date="2026-11-10",
                end_date="2026-12-09",
                db=db,
                user=DEMO_DIRECTOR,
            )

        self.assertEqual(res.university.id, "UNI001")
        self.assertEqual(res.data_mode, "synthetic")
        self.assertEqual(res.official_scenario.referral_increase_percent, 40)
        self.assertEqual(res.official_scenario.department_count, 12)
        self.assertEqual(res.official_scenario.typical_wait_days, 21)

        self.assertEqual(res.primary_metrics.referral_growth.value, 40.0)
        self.assertEqual(res.primary_metrics.fragmented_departments.value, 12)
        self.assertEqual(res.primary_metrics.typical_first_appointment_wait.value, 21)
        self.assertEqual(res.primary_metrics.active_waiting_list.value, 300)
        self.assertEqual(res.primary_metrics.abandoned_booking_attempts.value, 240)
        self.assertEqual(res.primary_metrics.weekly_appointment_capacity.value, 100)
        self.assertIsNone(res.primary_metrics.unknown_demand.value)

        self.assertEqual(len(res.historical_trend), 4)
        self.assertEqual(len(res.priority_findings), 3)
        self.assertEqual(len(res.department_summaries), 12)
        self.assertEqual(res.demand_summary.anonymous_reports, 180)
        self.assertIsNone(res.effort_summary.hei_score)
        self.assertFalse(res.module_availability.demand_module)

    def test_reporting_period_filter_updates_data_honestly(self) -> None:
        with SessionLocal() as db:
            sub_window = get_dashboard(
                department_id="D001",
                start_date="2026-11-10",
                end_date="2026-11-23",
                db=db,
                user=DEMO_DIRECTOR,
            )
            prev_window = get_dashboard(
                department_id="D001",
                start_date="2026-10-11",
                end_date="2026-11-09",
                db=db,
                user=DEMO_DIRECTOR,
            )

        self.assertEqual(len(sub_window.historical_trend), 2)
        self.assertLess(sub_window.demand_summary.visible_referrals_current, 700)

        # Previous 30d window has 500 referrals, 0 prior-to-previous referrals -> None growth
        self.assertEqual(prev_window.demand_summary.visible_referrals_current, 500)
        self.assertIsNone(prev_window.primary_metrics.referral_growth.value)
        self.assertIsNone(prev_window.primary_metrics.weekly_appointment_capacity.value)
        self.assertTrue(any("No weekly staff capacity" in w for w in prev_window.warnings))

    def test_dashboard_validation_and_auth_guard(self) -> None:
        with SessionLocal() as db:
            with self.assertRaises(HTTPException):
                get_dashboard(
                    department_id="D099",
                    start_date="2026-11-10",
                    end_date="2026-12-09",
                    db=db,
                    user=DEMO_DIRECTOR,
                )
            with self.assertRaises(HTTPException):
                get_dashboard(
                    department_id="D001",
                    start_date="2026-12-10",
                    end_date="2026-11-10",
                    db=db,
                    user=DEMO_DIRECTOR,
                )

        strict_settings = replace(settings, auth_required=True)
        with patch("app.core.auth.settings", strict_settings):
            with self.assertRaises(HTTPException) as ctx:
                get_leadership_user(authorization=None)
            self.assertEqual(ctx.exception.status_code, 401)

    def test_non_d001_department_does_not_claim_d001_referral_growth(self) -> None:
        with SessionLocal() as db:
            d002 = get_dashboard(
                department_id="D002",
                start_date="2026-11-10",
                end_date="2026-12-09",
                db=db,
                user=DEMO_DIRECTOR,
            )
        self.assertIsNone(d002.primary_metrics.referral_growth.value)
        self.assertTrue(any("D001 only" in w for w in d002.warnings))


if __name__ == "__main__":
    unittest.main()
