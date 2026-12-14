import unittest

from app.modules.demand.feedback_summary import MIN_GROUP_SIZE, apply_suppression
from app.modules.demand.metrics import coverage_metrics, pct
from app.modules.demand.service import build_finding
from app.modules.evidence.service import (
    count_abandoned,
    deduplicate_evidence,
    find_conflicts,
    load_seed,
)


class CoverageMetricsTests(unittest.TestCase):
    def test_d001_example_matches_expected_values(self):
        survey = {
            "needed_support": 60,
            "requested_support": 20,
            "received_support": 11,
            "reported_unmet_need": 49,
        }
        metrics, not_available = coverage_metrics(survey)
        self.assertEqual(not_available, [])
        self.assertEqual(metrics["tsc_pct"], 18.3)
        self.assertEqual(metrics["udr_pct"], 66.7)
        self.assertEqual(metrics["udm_pct"], 81.7)

    def test_zero_needed_gives_not_available_not_zero_percent(self):
        survey = {
            "needed_support": 0,
            "requested_support": 0,
            "received_support": 0,
            "reported_unmet_need": 0,
        }
        metrics, not_available = coverage_metrics(survey)
        self.assertIsNone(metrics)
        self.assertEqual(len(not_available), 3)

    def test_missing_counts_give_not_available(self):
        survey = {"needed_support": 60, "reported_unmet_need": 49}
        metrics, not_available = coverage_metrics(survey)
        self.assertIsNone(metrics)
        self.assertEqual(len(not_available), 3)

    def test_inconsistent_counts_are_rejected(self):
        survey = {
            "needed_support": 10,
            "requested_support": 5,
            "received_support": 8,  # more received than requested
            "reported_unmet_need": 3,
        }
        metrics, not_available = coverage_metrics(survey)
        self.assertIsNone(metrics)
        self.assertEqual(len(not_available), 3)

    def test_no_survey_gives_not_available(self):
        metrics, not_available = coverage_metrics(None)
        self.assertIsNone(metrics)
        self.assertEqual(len(not_available), 3)

    def test_pct_with_zero_denominator_is_none(self):
        self.assertIsNone(pct(5, 0))


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.evidence = load_seed("evidence_inputs")

    def test_duplicate_is_removed(self):
        kept, duplicates = deduplicate_evidence(self.evidence)
        self.assertEqual(duplicates, ["E003"])
        self.assertNotIn("E003", [e["evidence_id"] for e in kept])

    def test_conflict_is_flagged_not_averaged(self):
        kept, _ = deduplicate_evidence(self.evidence)
        conflicts = find_conflicts(kept)
        self.assertEqual(len(conflicts), 1)
        self.assertEqual(conflicts[0]["values"], [190, 240])
        self.assertEqual(conflicts[0]["evidence_ids"], ["E001", "E004"])

    def test_abandoned_count_comes_from_raw_records(self):
        bookings = load_seed("booking_records")
        self.assertEqual(count_abandoned(bookings, "D001"), 240)


class DemandFindingTests(unittest.TestCase):
    def test_finding_matches_contract_and_keeps_unknown_null(self):
        finding, demand, _ = build_finding("D001")
        for field in [
            "finding_id", "department_id", "title", "visible_referrals",
            "abandoned_attempts", "anonymous_reports", "unknown_demand",
            "confidence", "evidence_ids", "synthetic",
        ]:
            self.assertIn(field, finding)
        self.assertIsNone(finding["unknown_demand"])
        self.assertIsNone(demand["unknown_demand"])
        self.assertIn(finding["confidence"], ["low", "moderate", "high"])

    def test_confirmed_plus_possible_equals_abandoned(self):
        finding, demand, _ = build_finding("D001")
        total = (
            demand["confirmed_unmet_requests"]
            + demand["possible_access_friction"]
        )
        self.assertEqual(total, finding["abandoned_attempts"])


class SuppressionTests(unittest.TestCase):
    def test_small_groups_are_hidden(self):
        shown, hidden = apply_suppression({"a": MIN_GROUP_SIZE, "b": MIN_GROUP_SIZE - 1})
        self.assertEqual(shown, {"a": MIN_GROUP_SIZE})
        self.assertEqual(hidden, 1)


if __name__ == "__main__":
    unittest.main()