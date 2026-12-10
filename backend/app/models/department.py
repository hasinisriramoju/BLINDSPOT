from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base

class Department(Base):
    __tablename__ = "departments"

    id: Mapped[str] = mapped_column(
        String(20), primary_key=True
    )

    name: Mapped[str] = mapped_column(
        String(150), nullable=False
    )
