import json
from pathlib import Path

from app.database import Base, SessionLocal, engine
from app.models.department import Department
from app.models.referral import Referral
from app.models.university import University

ROOT_DIR = Path(__file__).resolve().parents[2]
SEED_DIR = ROOT_DIR / "data" / "seed"
UNIVERSITY_FILE = SEED_DIR / "university.json"
REFERRALS_FILE = SEED_DIR / "referrals.json"


def seed_database(session_factory=SessionLocal, db_engine=engine) -> dict[str, int]:
    """Idempotently seed Member 1 core tables from shared synthetic JSON inputs."""
    Base.metadata.create_all(bind=db_engine)

    with open(UNIVERSITY_FILE, encoding="utf-8") as file:
        uni_data = json.load(file)

    with open(REFERRALS_FILE, encoding="utf-8") as file:
        referrals_data = json.load(file)

    university_payload = uni_data["university"]

    with session_factory() as db:
        db.merge(
            University(
                id=university_payload["id"],
                name=university_payload["name"],
                total_students=university_payload["total_students"],
                timezone="UTC",
                synthetic=bool(university_payload.get("synthetic", True)),
            )
        )

        for department in uni_data["departments"]:
            db.merge(Department(**department))

        db.flush()

        for referral in referrals_data:
            db.merge(
                Referral(
                    referral_id=referral["referral_id"],
                    university_id=university_payload["id"],
                    department_id=referral["department_id"],
                    date=referral["date"],
                    period=referral["period"],
                    synthetic=bool(referral.get("synthetic", True)),
                )
            )

        db.commit()

        dept_count = db.query(Department).count()
        ref_count = db.query(Referral).count()

    return {"departments": dept_count, "referrals": ref_count}


if __name__ == "__main__":
    counts = seed_database()
    print("BLINDSPOT database seeded successfully.")
    print(f"Total departments: {counts['departments']}")
    print(f"Total referrals: {counts['referrals']}")
    print("Dataset: Synthetic demonstration data")
