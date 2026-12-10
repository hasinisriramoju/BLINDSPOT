"""Deterministic unit and integration tests for Module 01 backend analytics."""

from pathlib import Path
import sys
import unittest

from fastapi import HTTPException

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.auth import DEMO_DIRECTOR  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.modules.dashboard.analytics import (  # noqa: E402
    calculate_capacity_pressure,
    calculate_first_appointment_wait,
    calculate_referral_growth,
    count_deduplicated_waiting_list,
    rank_priority_findings,
)
from app.modules.dashboard.router import (  # noqa: E402
    get_dashboard,
    get_dashboard_finding_detail,
    list_dashboard_findings,
)


class DashboardAnalyticsTests(unittest.TestCase):
    def test_referral_growth_50_to_70_and_zero_previous(self) -> None:
        growth, note = calculate_referral_growth(70, 50)
        self.assertEqual(growth, 40.0)
        self.assertIsNone(note)

        zero_growth, zero_note = calculate_referral_growth(25, 0)
        self.assertIsNone(zero_growth)
        self.assertIsNotNone(zero_note)

    def test_median_wait_odd_even_empty_and_invalid_durations(self) -> None:
        odd = calculate_first_appointment_wait(
            [
                {"status": "booked", "wait_days": 10},
                {"status": "booked", "wait_days": 30},
                {"status": "booked", "wait_days": 21},
            ]
        )
        self.assertEqual(odd["median_days"], 21.0)
        self.assertEqual(odd["sample_size"], 3)

        even = calculate_first_appointment_wait(
            [
                {"status": "booked", "wait_days": 10},
                {"status": "booked", "wait_days": 14},
                {"status": "booked", "wait_days": 21},
                {"status": "booked", "wait_days": 28},
            ]
        )
        self.assertEqual(even["median_days"], 17.5)
        self.assertEqual(even["sample_size"], 4)

        empty = calculate_first_appointment_wait([])
        self.assertIsNone(empty["median_days"])
        self.assertEqual(empty["sample_size"], 0)

        filtered = calculate_first_appointment_wait(
            [
                {"status": "booked", "wait_days": -4},
                {"status": "cancelled", "wait_days": 5},
                {"status": "booked", "wait_days": 12, "is_followup": True},
                {"status": "booked", "wait_days": None},
                {"status": "booked", "wait_days": 19},
            ]
        )
        self.assertEqual(filtered["median_days"], 19.0)
        self.assertEqual(filtered["sample_size"], 1)
        self.assertEqual(filtered["invalid_negative_count"], 1)
        self.assertEqual(filtered["excluded_missing_count"], 1)

    def test_waiting_list_deduplication(self) -> None:
        count = count_deduplicated_waiting_list(
            [
                {"booking_id": "B1", "journey_id": "J1", "status": "pending"},
                {"booking_id": "B2", "journey_id": "J1", "status": "pending"},
                {"booking_id": "B3", "journey_id": "J2", "status": "pending"},
                {"booking_id": "B4", "journey_id": "J3", "status": "booked"},
            ]
        )
        self.assertEqual(count, 2)

    def test_capacity_shortage_and_zero_capacity(self) -> None:
        canonical = calculate_capacity_pressure(70, 60)
        self.assertEqual(canonical["shortage"], 10)
        self.assertEqual(canonical["pressure_percent"], 116.67)

        zero_cap = calculate_capacity_pressure(70, 0)
        self.assertEqual(zero_cap["shortage"], 70)
        self.assertIsNone(zero_cap["pressure_percent"])

        missing_cap = calculate_capacity_pressure(70, None)
        self.assertIsNone(missing_cap["shortage"])
        self.assertIsNone(missing_cap["pressure_percent"])

    def test_router_from_to_aliases_university_isolation_and_findings(self) -> None:
        with SessionLocal() as db:
            # from/to aliases update period cleanly
            res = get_dashboard(
                department_id="D001",
                university_id="UNI001",
                start_date=None,
                end_date=None,
                from_date="2026-11-10",
                to_date="2026-11-23",
                db=db,
                user=DEMO_DIRECTOR,
            )
            self.assertEqual(len(res.historical_trend), 2)

            # Empty/missing future window returns empty chart points & None metrics
            future = get_dashboard(
                department_id="D001",
                university_id=None,
                start_date="2027-01-01",
                end_date="2027-01-14",
                from_date=None,
                to_date=None,
                db=db,
                user=DEMO_DIRECTOR,
            )
            self.assertEqual(len(future.historical_trend), 0)
            self.assertIsNone(future.primary_metrics.weekly_appointment_capacity.value)

            # Cross-university request rejected (403)
            with self.assertRaises(HTTPException) as uni_ctx:
                get_dashboard(
                    department_id="D001",
                    university_id="UNI999",
                    start_date=None,
                    end_date=None,
                    from_date=None,
                    to_date=None,
                    db=db,
                    user=DEMO_DIRECTOR,
                )
            self.assertEqual(uni_ctx.exception.status_code, 403)

            # Findings & Evidence endpoints
            findings = list_dashboard_findings(
                department_id="D001",
                university_id=None,
                db=db,
                user=DEMO_DIRECTOR,
            )
            self.assertEqual(len(findings), 3)

            detail = get_dashboard_finding_detail(
                finding_id="F003",
                university_id=None,
                db=db,
                user=DEMO_DIRECTOR,
            )
            self.assertEqual(detail["finding"]["id"], "F003")
            self.assertEqual(len(detail["evidence"]), 5)

            with self.assertRaises(HTTPException) as not_found:
                get_dashboard_finding_detail(
                    finding_id="F999",
                    university_id=None,
                    db=db,
                    user=DEMO_DIRECTOR,
                )
            self.assertEqual(not_found.exception.status_code, 404)

    def test_deterministic_priority_finding_ranking(self) -> None:
        sample = [
            {"id": "F003", "priority": "medium", "evidence_status": "possible"},
            {"id": "F002", "priority": "high", "evidence_status": "estimated"},
            {"id": "F001", "priority": "high", "evidence_status": "observed"},
        ]
        ranked_default = rank_priority_findings(sample)
        self.assertEqual([f["id"] for f in ranked_default], ["F001", "F002", "F003"])

        # Once F001 has a verified improved outcome, unresolved F002 ranks first
        ranked_after_f001 = rank_priority_findings(sample, completed_finding_ids={"F001"})
        self.assertEqual([f["id"] for f in ranked_after_f001], ["F002", "F003", "F001"])


if __name__ == "__main__":
    unittest.main()
