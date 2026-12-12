from fastapi import HTTPException
from sqlalchemy.orm import Session


def get_validated_finding(
    db: Session,
    finding_id: str
) -> dict:

    # Member 2's finding service integration point.

    raise HTTPException(
        status_code=503,
        detail="Finding provider has not been connected."
    )