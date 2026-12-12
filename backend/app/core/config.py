"""Server-side configuration and environment validation for BLINDSPOT."""

from dataclasses import dataclass
import os


def _parse_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_csv(value: str | None, default: list[str]) -> list[str]:
    if not value or not value.strip():
        return default
    return [item.strip() for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    """Validated runtime settings loaded from environment variables."""

    app_name: str
    app_version: str
    environment: str
    database_url: str
    auth_required: bool
    allow_demo_login: bool
    auth_secret: str
    token_ttl_seconds: int
    cors_origins: list[str]
    demo_director_email: str
    demo_director_password: str


def load_settings() -> Settings:
    """Load and validate backend environment configuration."""
    environment = os.getenv("BLINDSPOT_ENV", "development").strip().lower()
    auth_required = _parse_bool(
        os.getenv("AUTH_REQUIRED"),
        default=(environment == "production"),
    )
    if environment == "production" and not auth_required:
        raise ValueError("AUTH_REQUIRED cannot be disabled in production.")

    allow_demo_login = _parse_bool(
        os.getenv("ALLOW_DEMO_LOGIN"),
        default=(environment != "production"),
    )
    auth_secret = os.getenv(
        "AUTH_SECRET",
        "blindspot-local-dev-secret-change-in-production",
    )
    if environment == "production" and auth_secret.startswith("blindspot-local-dev"):
        raise ValueError("AUTH_SECRET must be explicitly configured in production.")

    ttl_raw = os.getenv("TOKEN_TTL_SECONDS", "28800")
    try:
        token_ttl_seconds = int(ttl_raw)
    except ValueError as exc:
        raise ValueError("TOKEN_TTL_SECONDS must be an integer.") from exc
    if token_ttl_seconds <= 0:
        raise ValueError("TOKEN_TTL_SECONDS must be positive.")

    return Settings(
        app_name="BLINDSPOT API",
        app_version="1.0.0",
        environment=environment,
        database_url=os.getenv("DATABASE_URL", ""),
        auth_required=auth_required,
        allow_demo_login=allow_demo_login,
        auth_secret=auth_secret,
        token_ttl_seconds=token_ttl_seconds,
        cors_origins=_parse_csv(
            os.getenv("CORS_ORIGINS"),
            default=["http://localhost:5173", "http://127.0.0.1:5173"],
        ),
        demo_director_email=os.getenv(
            "DEMO_DIRECTOR_EMAIL",
            "director@demo-university.edu",
        ),
        demo_director_password=os.getenv(
            "DEMO_DIRECTOR_PASSWORD",
            "blindspot-demo-2026",
        ),
    )


settings = load_settings()
