import unittest

from fastapi import HTTPException

from app.core.auth import DEMO_DIRECTOR, get_leadership_user
from app.modules.demand.feedback_summary import MIN_GROUP_SIZE
from app.modules.demand.router import router as demand_router
from app.modules.evidence.router import get_evidence
from app.modules.evidence.router import router as evidence_router


def _routes(method):
    """All API routes of the demand and evidence routers for one HTTP method."""
    found = []
    for router in (demand_router, evidence_router):
        for route in router.routes:
            if hasattr(route, "dependant") and method in getattr(route, "methods", set()):
                found.append(route)
    return found


def _uses_leadership_auth(route):
    return any(
        dep.call is get_leadership_user for dep in route.dependant.dependencies
    )


class ProtectedEndpointTests(unittest.TestCase):
    def test_all_demand_and_evidence_get_routes_require_leadership_auth(self):
        routes = _routes("GET")
        paths = {r.path for r in routes}
        for expected in [
            "/api/demand/findings",
            "/api/demand/categories",
            "/api/demand/access-metrics",
            "/api/demand/feedback-summary",
            "/api/evidence",
        ]:
            self.assertIn(expected, paths)
        for route in routes:
            self.assertTrue(
                _uses_leadership_auth(route),
                f"{route.path} is not protected by leadership auth",
            )

    def test_feedback_post_stays_public(self):
        routes = [r for r in _routes("POST") if r.path == "/api/feedback"]
        self.assertEqual(len(routes), 1)
        self.assertFalse(_uses_leadership_auth(routes[0]))

    def test_other_university_is_refused(self):
        with self.assertRaises(HTTPException) as ctx:
            get_evidence(university_id="UNI999", user=DEMO_DIRECTOR)
        self.assertEqual(ctx.exception.status_code, 403)


class SuppressionOnReadEndpointsTests(unittest.TestCase):
    def test_small_people_counts_are_hidden_in_evidence(self):
        rows = get_evidence(university_id=None, user=DEMO_DIRECTOR)
        e005 = next(r for r in rows if r["evidence_id"] == "E005")
        self.assertIsNone(e005["value"])
        self.assertTrue(e005["suppressed"])
        for row in rows:
            if row["unit"] in ("responses", "reports") and row["value"] is not None:
                self.assertGreaterEqual(row["value"], MIN_GROUP_SIZE)

    def test_large_counts_stay_visible(self):
        rows = get_evidence(university_id=None, user=DEMO_DIRECTOR)
        e002 = next(r for r in rows if r["evidence_id"] == "E002")
        self.assertEqual(e002["value"], 180)


if __name__ == "__main__":
    unittest.main()