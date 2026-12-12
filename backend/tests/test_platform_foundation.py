"""Platform foundation tests (stdlib unittest, no extra dependencies)."""

import sys
from pathlib import Path
import unittest

from fastapi import HTTPException

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.auth import (  # noqa: E402
    DEMO_DIRECTOR,
    LoginRequest,
    auth_status,
    create_access_token,
    demo_login,
    get_leadership_user,
    login,
    verify_access_token,
)
from app.core.config import settings  # noqa: E402
from app.core.logging import sanitize_log_context  # noqa: E402
from app.core.validation import validate_date_range, validate_department_id  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.main import get_baseline, get_departments, health  # noqa: E402


class PlatformFoundationTests(unittest.TestCase):
    def test_existing_endpoints_work(self) -> None:
        with SessionLocal() as db:
            health_res = health(db)
            self.assertEqual(health_res["status"], "running")
            self.assertEqual(health_res["database"], "connected")

            departments = get_departments(db, user=DEMO_DIRECTOR)
            self.assertEqual(len(departments), 12)
            self.assertEqual(departments[0]["id"], "D001")

        baseline = get_baseline(user=DEMO_DIRECTOR)
        self.assertEqual(baseline["university"]["id"], "UNI001")
        self.assertEqual(baseline["baseline"]["referral_increase_percent"], 40)

    def test_validation_helpers(self) -> None:
        self.assertEqual(validate_department_id("d001"), "D001")
        with self.assertRaises(HTTPException):
            validate_department_id("D099")

        start, end = validate_date_range("2026-11-10", "2026-12-09")
        self.assertEqual(str(start), "2026-11-10")
        self.assertEqual(str(end), "2026-12-09")

        with self.assertRaises(HTTPException):
            validate_date_range("2026-12-10", "2026-11-10")

    def test_token_roundtrip_and_demo_auth(self) -> None:
        token = create_access_token(DEMO_DIRECTOR)
        parsed = verify_access_token(token)
        self.assertEqual(parsed.user_id, DEMO_DIRECTOR.user_id)
        self.assertEqual(parsed.university_id, "UNI001")

        status = auth_status()
        self.assertEqual(status.auth_required, settings.auth_required)

        demo_res = demo_login()
        self.assertEqual(demo_res.token_type, "bearer")
        self.assertEqual(demo_res.user.role, "director_of_wellbeing")

        login_res = login(
            LoginRequest(
                email=settings.demo_director_email,
                password=settings.demo_director_password,
            )
        )
        self.assertEqual(login_res.user.auth_mode, "authenticated")

        with self.assertRaises(HTTPException):
            login(LoginRequest(email="wrong@example.com", password="bad"))

        # Default AUTH_REQUIRED=false resolves demo director without header
        if not settings.auth_required:
            resolved = get_leadership_user(authorization=None)
            self.assertEqual(resolved.user_id, DEMO_DIRECTOR.user_id)

    def test_log_sanitization(self) -> None:
        clean = sanitize_log_context(
            {"department_id": "D001", "password": "secret", "token": "abc"}
        )
        self.assertEqual(clean["department_id"], "D001")
        self.assertEqual(clean["password"], "[REDACTED]")
        self.assertEqual(clean["token"], "[REDACTED]")


if __name__ == "__main__":
    unittest.main()
