from contextlib import asynccontextmanager
import json
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.auth import (
    LeadershipUser,
    enforce_university_scope,
    get_leadership_user,
    router as auth_router,
)
from app.core.config import settings
from app.core.errors import register_exception_handlers
from app.database import Base, engine, get_db
import app.models
from app.models.department import Department
from app.modules.dashboard.router import router as dashboard_router
from app.modules.demand.router import router as demand_router
from app.modules.evidence.router import router as evidence_router
from app.modules.human_effort.router import router as human_effort_router
from app.modules.simulator.router import router as simulator_router
from app.modules.workflow.router import router as workflow_router

from app.seed_workflow import seed_workflow_scenarios

@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_workflow_scenarios()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

register_exception_handlers(app)
app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(demand_router)
app.include_router(evidence_router)
app.include_router(human_effort_router)
app.include_router(simulator_router)
app.include_router(workflow_router)

@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))

    return {
        "status": "running",
        "project": "BLINDSPOT",
        "database": "connected",
    }


@app.get("/api/departments")
def get_departments(
    db: Session = Depends(get_db),
    user: LeadershipUser = Depends(get_leadership_user),
):
    enforce_university_scope(user, None)
    departments = db.scalars(
        select(Department).order_by(Department.id)
    ).all()

    return [
        {"id": department.id, "name": department.name}
        for department in departments
    ]


@app.get("/api/baseline")
def get_baseline(
    user: LeadershipUser = Depends(get_leadership_user),
):
    seed_file = (
        Path(__file__).resolve().parents[2]
        / "data"
        / "seed"
        / "university.json"
    )

    with open(seed_file, encoding="utf-8") as file:
        data = json.load(file)

    enforce_university_scope(user, data["university"]["id"])

    return {
        "university": data["university"],
        "baseline": data["baseline"],
    }
