"""Structured application logging that avoids leaking sensitive records."""

import logging

REDACT_KEYS = {"password", "token", "authorization", "secret", "email"}


def get_logger(name: str = "blindspot") -> logging.Logger:
    """Return a configured application logger without duplicate handlers."""
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        logger.propagate = False
    return logger


def sanitize_log_context(context: dict[str, object]) -> dict[str, object]:
    """Redact sensitive keys before writing diagnostic log fields."""
    return {
        key: ("[REDACTED]" if key.lower() in REDACT_KEYS else value)
        for key, value in context.items()
    }
