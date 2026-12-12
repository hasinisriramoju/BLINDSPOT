"""Toggleable HMAC-signed leadership authentication and authorization."""

import base64
from dataclasses import dataclass
import hashlib
import hmac
import json
import time

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("blindspot.auth")

router = APIRouter(prefix="/api/auth", tags=["auth"])

ALLOWED_LEADERSHIP_ROLES = frozenset(
    {"director_of_wellbeing", "wellbeing_admin"}
)
AUTHORIZED_UNIVERSITY_ID = "UNI001"


@dataclass(frozen=True)
class LeadershipUser:
    """Authenticated leadership profile scoped to an authorized university."""

    user_id: str
    name: str
    role: str
    university_id: str
    auth_mode: str
    is_active: bool = True


DEMO_DIRECTOR = LeadershipUser(
    user_id="U-DIR-001",
    name="Director of Student Wellbeing",
    role="director_of_wellbeing",
    university_id=AUTHORIZED_UNIVERSITY_ID,
    auth_mode="demo",
    is_active=True,
)


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthStatusResponse(BaseModel):
    auth_required: bool
    allow_demo_login: bool


class AuthUserResponse(BaseModel):
    user_id: str
    name: str
    role: str
    university_id: str
    auth_mode: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    expires_in: int
    user: AuthUserResponse


def _b64_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(
    user: LeadershipUser,
    ttl_seconds: int | None = None,
) -> str:
    """Create a signed stateless bearer token for leadership sessions."""
    ttl = settings.token_ttl_seconds if ttl_seconds is None else ttl_seconds
    payload = {
        "sub": user.user_id,
        "name": user.name,
        "role": user.role,
        "university_id": user.university_id,
        "auth_mode": user.auth_mode,
        "is_active": user.is_active,
        "exp": int(time.time()) + ttl,
    }
    body = _b64_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signature = hmac.new(
        settings.auth_secret.encode("utf-8"),
        body.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{body}.{_b64_encode(signature)}"


def verify_access_token(token: str) -> LeadershipUser:
    """Verify token signature, expiration, active status, role, and university."""
    try:
        body, sig = token.split(".", 1)
    except ValueError as exc:
        raise HTTPException(
            status_code=401, detail="Invalid authentication token."
        ) from exc

    expected_sig = hmac.new(
        settings.auth_secret.encode("utf-8"),
        body.encode("ascii"),
        hashlib.sha256,
    ).digest()
    if not hmac.compare_digest(_b64_encode(expected_sig), sig):
        raise HTTPException(status_code=401, detail="Invalid authentication token.")

    try:
        payload = json.loads(_b64_decode(body).decode("utf-8"))
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=401, detail="Malformed authentication token."
        ) from exc

    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Authentication token expired.")

    user = LeadershipUser(
        user_id=str(payload.get("sub", "")),
        name=str(payload.get("name", "")),
        role=str(payload.get("role", "")),
        university_id=str(payload.get("university_id", "")),
        auth_mode=str(payload.get("auth_mode", "token")),
        is_active=bool(payload.get("is_active", True)),
    )
    return authorize_leadership_user(user)


def authorize_leadership_user(user: LeadershipUser) -> LeadershipUser:
    """Enforce active profile, allowed leadership role, and university membership."""
    if not user.is_active:
        raise HTTPException(status_code=403, detail="User profile is inactive.")
    if user.role not in ALLOWED_LEADERSHIP_ROLES:
        raise HTTPException(
            status_code=403,
            detail="Insufficient leadership permissions.",
        )
    if user.university_id != AUTHORIZED_UNIVERSITY_ID:
        raise HTTPException(
            status_code=403,
            detail="Cross-university access denied.",
        )
    return user


def enforce_university_scope(
    user: LeadershipUser,
    requested_university_id: str | None,
) -> str:
    """Never trust a browser-supplied university_id that differs from the user's scope."""
    if (
        requested_university_id is not None
        and requested_university_id.strip().upper() != user.university_id
    ):
        raise HTTPException(
            status_code=403,
            detail="Requested university is outside authorized scope.",
        )
    return user.university_id


def get_leadership_user(
    authorization: str | None = Header(default=None),
) -> LeadershipUser:
    """
    Resolve and authorize the active leadership user.

    When AUTH_REQUIRED=false (default for independent teammate development),
    requests without an Authorization header resolve to DEMO_DIRECTOR.
    When AUTH_REQUIRED=true, a valid Bearer token is mandatory.
    """
    if authorization is not None:
        if not authorization.startswith("Bearer "):
            raise HTTPException(
                status_code=401, detail="Invalid Authorization header scheme."
            )
        token = authorization.removeprefix("Bearer ").strip()
        return verify_access_token(token)

    if settings.auth_required:
        raise HTTPException(
            status_code=401,
            detail="Leadership authentication required.",
        )

    return authorize_leadership_user(DEMO_DIRECTOR)


@router.get("/status", response_model=AuthStatusResponse)
def auth_status() -> AuthStatusResponse:
    """Expose non-sensitive authentication mode metadata for the UI shell."""
    return AuthStatusResponse(
        auth_required=settings.auth_required,
        allow_demo_login=settings.allow_demo_login,
    )


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest) -> LoginResponse:
    """Authenticate an authorized university leadership account."""
    email_ok = hmac.compare_digest(
        payload.email.strip().lower(),
        settings.demo_director_email.lower(),
    )
    password_ok = hmac.compare_digest(
        payload.password,
        settings.demo_director_password,
    )
    if not (email_ok and password_ok):
        logger.warning("Failed leadership login attempt.")
        raise HTTPException(status_code=401, detail="Invalid leadership credentials.")

    user = LeadershipUser(
        user_id=DEMO_DIRECTOR.user_id,
        name=DEMO_DIRECTOR.name,
        role=DEMO_DIRECTOR.role,
        university_id=DEMO_DIRECTOR.university_id,
        auth_mode="authenticated",
    )
    return LoginResponse(
        access_token=create_access_token(user),
        token_type="bearer",
        expires_in=settings.token_ttl_seconds,
        user=AuthUserResponse(
            user_id=user.user_id,
            name=user.name,
            role=user.role,
            university_id=user.university_id,
            auth_mode=user.auth_mode,
        ),
    )


@router.post("/demo", response_model=LoginResponse)
def demo_login() -> LoginResponse:
    """Issue a synthetic demo director token without exposing credentials to clients."""
    if not settings.allow_demo_login:
        raise HTTPException(status_code=403, detail="Demo login is disabled.")
    return LoginResponse(
        access_token=create_access_token(DEMO_DIRECTOR),
        token_type="bearer",
        expires_in=settings.token_ttl_seconds,
        user=AuthUserResponse(
            user_id=DEMO_DIRECTOR.user_id,
            name=DEMO_DIRECTOR.name,
            role=DEMO_DIRECTOR.role,
            university_id=DEMO_DIRECTOR.university_id,
            auth_mode=DEMO_DIRECTOR.auth_mode,
        ),
    )


@router.post("/refresh", response_model=LoginResponse)
def refresh_session(
    authorization: str | None = Header(default=None),
) -> LoginResponse:
    """Refresh an active valid leadership Bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Bearer token required to refresh.")
    token = authorization.removeprefix("Bearer ").strip()
    user = verify_access_token(token)
    return LoginResponse(
        access_token=create_access_token(user),
        token_type="bearer",
        expires_in=settings.token_ttl_seconds,
        user=AuthUserResponse(
            user_id=user.user_id,
            name=user.name,
            role=user.role,
            university_id=user.university_id,
            auth_mode=user.auth_mode,
        ),
    )


@router.post("/logout")
def logout() -> dict[str, str]:
    """Acknowledge client token discard for stateless sessions."""
    return {"status": "signed_out"}


@router.get("/me", response_model=AuthUserResponse)
def current_user(
    user: LeadershipUser = Depends(get_leadership_user),
) -> AuthUserResponse:
    """Return the active authorized leadership profile."""
    return AuthUserResponse(
        user_id=user.user_id,
        name=user.name,
        role=user.role,
        university_id=user.university_id,
        auth_mode=user.auth_mode,
    )
