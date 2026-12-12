from sqlalchemy import (
    String,
    Integer,
    Boolean,
    ForeignKey,
    JSON,
    DateTime,
    func
)

from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime

from app.database import Base


class Simulation(Base):

    __tablename__ = "simulations"

    simulation_id: Mapped[str] = mapped_column(
        String(50),
        primary_key=True
    )

    finding_id: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True
    )

    department_id: Mapped[str] = mapped_column(
        ForeignKey("departments.id"),
        nullable=False,
        index=True
    )

    strategy: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    projected_weekly_capacity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    projected_wait_days: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    estimated_cost: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    feasible: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False
    )

    assumptions: Mapped[list] = mapped_column(
        JSON,
        nullable=False
    )

    inputs: Mapped[dict] = mapped_column(
        JSON,
        nullable=False
    )

    outputs: Mapped[dict] = mapped_column(
        JSON,
        nullable=False
    )

    synthetic: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )