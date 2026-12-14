from datetime import date

from sqlalchemy import Boolean, Date, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class SubmittedFeedback(Base):
    """Anonymous feedback submitted through the form. Date only, no identity."""

    __tablename__ = "submitted_feedback"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    department_id: Mapped[str] = mapped_column(String(4))
    category: Mapped[str] = mapped_column(String(50))
    message: Mapped[str] = mapped_column(String(500))
    submitted_on: Mapped[date] = mapped_column(Date, default=date.today)
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)