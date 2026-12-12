from pydantic import BaseModel


class DepartmentCapacity(BaseModel):

    department_id: str
    weekly_capacity: int
    productive_hours: float
    administrative_hours: float
    current_wait_days: int | None
    synthetic: bool = True


class WeeklyWorkload(BaseModel):

    week_start: str
    scheduled_hours: float
    productive_hours: float
    administrative_hours: float
    other_hours: float
    unavailable_hours: float


class DepartmentEffort(BaseModel):

    department_id: str
    week_start: str

    scheduled_hours: float
    productive_hours: float
    administrative_hours: float
    other_hours: float
    unavailable_hours: float

    productive_percentage: float | None
    administrative_percentage: float | None

    weekly_capacity: int
    current_wait_days: int | None
    backlog_requests: int | None
    appointment_minutes: int | None

    recoverable_hours: float | None
    potential_additional_slots: int | None

    workload_trend: list[WeeklyWorkload]

    handoff_count: int | None
    duplicate_task_count: int | None
    handoff_delay_hours: float | None

    assumptions: list[str]

    synthetic: bool = True