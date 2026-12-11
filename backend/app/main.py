from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import Base, engine, get_db
import app.models

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(
    title="BLINDSPOT API",
    version="1.0.0",
    lifespan=lifespan
)
from app.modules.demand.router import router as demand_router
from app.modules.evidence.router import router as evidence_router

app.include_router(demand_router)
app.include_router(evidence_router)
@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))

    return {
        "status": "running",
        "project": "BLINDSPOT",
        "database": "connected"
    }


from sqlalchemy import select
from app.models.department import Department


@app.get("/api/departments")
def get_departments(db: Session = Depends(get_db)):
    departments = db.scalars(
        select(Department).order_by(Department.id)
    ).all()

    return [
        {"id": department.id, "name": department.name}
        for department in departments
    ]


import json
from pathlib import Path


@app.get("/api/baseline")
def get_baseline():
    seed_file = (
        Path(__file__).resolve().parents[2]
        / "data"
        / "seed"
        / "university.json"
    )

    with open(seed_file, encoding="utf-8") as file:
        data = json.load(file)

    return {
        "university": data["university"],
        "baseline": data["baseline"]
    }
