import re
from pydantic import BaseModel, Field, field_validator

from app.modules.evidence.service import load_seed

# Allowed categories are taken from the shared seed data, so they always match it
ALLOWED_CATEGORIES = {f["category"] for f in load_seed("student_feedback")}
VALID_DEPARTMENTS = {f"D{i:03d}" for i in range(1, 13)}

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s().-]{7,}\d)")
_URL_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
_STUDENT_ID_RE = re.compile(
    r"\b(?:student\s*id|roll\s*(?:no|number)|id\s*#)\s*[:#-]?\s*[A-Za-z0-9-]{4,}\b",
    re.IGNORECASE,
)


def contains_identifying_contact_details(text: str) -> bool:
    """Detect common email, phone, URL, or student-ID patterns in feedback text."""
    return bool(
        _EMAIL_RE.search(text)
        or _PHONE_RE.search(text)
        or _URL_RE.search(text)
        or _STUDENT_ID_RE.search(text)
    )


class FeedbackIn(BaseModel):
    department_id: str
    category: str
    message: str = Field(min_length=1, max_length=500)

    @field_validator("department_id")
    @classmethod
    def check_department(cls, value):
        if value not in VALID_DEPARTMENTS:
            raise ValueError("department_id must be between D001 and D012")
        return value

    @field_validator("category")
    @classmethod
    def check_category(cls, value):
        if value not in ALLOWED_CATEGORIES:
            raise ValueError(f"category must be one of {sorted(ALLOWED_CATEGORIES)}")
        return value

    @field_validator("message")
    @classmethod
    def clean_message(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("message cannot be empty")
        if contains_identifying_contact_details(value):
            raise ValueError(
                "Feedback must stay anonymous: please remove emails, phone numbers, links, or student IDs."
            )
        return value