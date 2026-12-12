"""Security, authorization, role-tampering, and secret-exposure tests."""

from dataclasses import replace
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from fastapi import HTTPException

BACKEND_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BACKEND_DIR.parent
FRONTEND_SRC = ROOT_DIR / "frontend" / "src"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.auth import (  # noqa: E402
    DEMO_DIRECTOR,
    LoginRequest,
    auth_status,
    authorize_leadership_user,
    create_access_token,
    current_user,
    enforce_university_scope,
    get_leadership_user,
    login,
    logout,
    refresh_session,
    verify_access_token,
)
from app.core.config import load_settings, settings  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.main import get_baseline, get_departments, health  # noqa: E402


class SecurityAndAuthTests(unittest.TestCase):
    def test_unauthenticated_blocked_when_auth_required(self) -> None:
        strict_settings = replace(settings, auth_required=True)
        with patch("app.core.auth.settings", strict_settings):
            with self.assertRaises(HTTPException) as ctx:
                get_leadership_user(authorization=None)
            self.assertEqual(ctx.exception.status_code, 401)

            # Public health & auth status remain accessible without credentials
            with SessionLocal() as db:
                self.assertEqual(health(db)["status"], "running")
            self.assertTrue(auth_status().auth_required)

    def test_valid_login_refresh_and_logout(self) -> None:
        res = login(
            LoginRequest(
                email=settings.demo_director_email,
                password=settings.demo_director_password,
            )
        )
        self.assertEqual(res.token_type, "bearer")
        self.assertGreater(res.expires_in, 0)

        resolved = get_leadership_user(authorization=f"Bearer {res.access_token}")
        self.assertEqual(resolved.role, "director_of_wellbeing")
        self.assertEqual(current_user(resolved).university_id, "UNI001")

        refreshed = refresh_session(authorization=f"Bearer {res.access_token}")
        self.assertEqual(refreshed.user.user_id, resolved.user_id)
        self.assertEqual(logout()["status"], "signed_out")

    def test_invalid_credentials_and_expired_token(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            login(LoginRequest(email="director@demo-university.edu", password="wrong"))
        self.assertEqual(ctx.exception.status_code, 401)

        expired = create_access_token(DEMO_DIRECTOR, ttl_seconds=-10)
        with self.assertRaises(HTTPException) as exp_ctx:
            verify_access_token(expired)
        self.assertEqual(exp_ctx.exception.status_code, 401)

        with self.assertRaises(HTTPException) as ref_ctx:
            refresh_session(authorization=f"Bearer {expired}")
        self.assertEqual(ref_ctx.exception.status_code, 401)

    def test_role_tampering_and_unauthorized_role_rejected(self) -> None:
        # Tampered token signature rejected (401)
        valid_token = create_access_token(DEMO_DIRECTOR)
        body, sig = valid_token.split(".", 1)
        tampered = f"{body}.{'A' * len(sig)}"
        with self.assertRaises(HTTPException) as sig_ctx:
            verify_access_token(tampered)
        self.assertEqual(sig_ctx.exception.status_code, 401)

        # Signed-in non-leadership user rejected (403)
        student_user = replace(DEMO_DIRECTOR, role="student")
        student_token = create_access_token(student_user)
        with self.assertRaises(HTTPException) as role_ctx:
            verify_access_token(student_token)
        self.assertEqual(role_ctx.exception.status_code, 403)

        # Inactive user rejected (403)
        inactive_user = replace(DEMO_DIRECTOR, is_active=False)
        with self.assertRaises(HTTPException) as active_ctx:
            authorize_leadership_user(inactive_user)
        self.assertEqual(active_ctx.exception.status_code, 403)

    def test_cross_university_isolation(self) -> None:
        other_uni_user = replace(DEMO_DIRECTOR, university_id="UNI999")
        other_token = create_access_token(other_uni_user)
        with self.assertRaises(HTTPException) as uni_ctx:
            verify_access_token(other_token)
        self.assertEqual(uni_ctx.exception.status_code, 403)

        with self.assertRaises(HTTPException) as scope_ctx:
            enforce_university_scope(DEMO_DIRECTOR, "UNI999")
        self.assertEqual(scope_ctx.exception.status_code, 403)

        with SessionLocal() as db:
            self.assertEqual(len(get_departments(db, user=DEMO_DIRECTOR)), 12)
        self.assertEqual(get_baseline(user=DEMO_DIRECTOR)["university"]["id"], "UNI001")

    def test_production_env_enforces_auth_and_blocks_demo_login(self) -> None:
        with patch.dict(
            os.environ,
            {
                "BLINDSPOT_ENV": "production",
                "AUTH_SECRET": "test-production-secret-32-chars-minimum",
            },
            clear=False,
        ):
            prod = load_settings()
            self.assertTrue(prod.auth_required)
            self.assertFalse(prod.allow_demo_login)

        with patch.dict(
            os.environ,
            {
                "BLINDSPOT_ENV": "production",
                "AUTH_REQUIRED": "false",
                "AUTH_SECRET": "test-production-secret-32-chars-minimum",
            },
            clear=False,
        ):
            with self.assertRaises(ValueError):
                load_settings()

    def test_no_secrets_in_frontend_source(self) -> None:
        forbidden = [
            "blindspot-demo-2026",
            "blindspot-local-dev-secret",
            "AUTH_SECRET",
            "DEMO_DIRECTOR_PASSWORD",
        ]
        for file_path in FRONTEND_SRC.rglob("*"):
            if file_path.is_file() and file_path.suffix in {".ts", ".tsx", ".js", ".jsx"}:
                content = file_path.read_text(encoding="utf-8")
                for needle in forbidden:
                    self.assertNotIn(
                        needle,
                        content,
                        f"Forbidden secret string '{needle}' found in {file_path}",
                    )


if __name__ == "__main__":
    unittest.main()
