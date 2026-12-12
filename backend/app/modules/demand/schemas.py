from pydantic import BaseModel, Field, field_validator

from app.modules.evidence.service import load_seed

# Allowed categories are taken from the shared seed data, so they always match it
ALLOWED_CATEGORIES = {f["category"] for f in load_seed("student_feedback")}
VALID_DEPARTMENTS = {f"D{i:03d}" for i in range(1, 13)}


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
        return value