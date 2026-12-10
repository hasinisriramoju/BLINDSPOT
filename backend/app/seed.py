import json
from pathlib import Path

from app.database import Base, engine, SessionLocal
from app.models.department import Department

ROOT_DIR = Path(__file__).resolve().parents[2]

SEED_FILE = ROOT_DIR / "data" / "seed" / "university.json"


def seed_database():
    Base.metadata.create_all(bind=engine)

    with open(SEED_FILE, encoding="utf-8") as file:
        data = json.load(file)

    with SessionLocal() as db:
        for department in data["departments"]:
            db.merge(Department(**department))

        db.commit()

        count = db.query(Department).count()

    print("BLINDSPOT database seeded successfully.")
    print(f"Total departments: {count}")
    print("Dataset: Synthetic demonstration data")


if __name__ == "__main__":
    seed_database()
