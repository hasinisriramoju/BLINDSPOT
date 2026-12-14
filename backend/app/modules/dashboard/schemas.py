"""Pydantic response schemas for Module 01 (Leadership Command Center)."""

from typing import Any, Literal
from pydantic import BaseModel

EvidenceClassification = Literal["observed", "estimated", "possible", "unknown"]
Confidence = Literal["low", "moderate", "high"]
DataMode = Literal["synthetic", "projected", "observed", "mock"]
PriorityLevel = Literal["low", "medium", "high"]
ProblemType = Literal[
    "rising_demand", "department_fragmentation", "appointment_delay"
]


class UniversityInfo(BaseModel):
    id: str
    name: str
    total_students: int
    synthetic: bool


class ReportingPeriod(BaseModel):
    start_date: str
    end_date: str
    previous_start_date: str
    previous_end_date: str
    days: int


class OfficialScenario(BaseModel):
    referral_increase_percent: int
    department_count: int
    typical_wait_days: int


class MetricSchema(BaseModel):
    value: float | int | None
    unit: str
    source: str
    evidence_status: EvidenceClassification
    period_start: str
    period_end: str
    sample_size: int | None
    updated_at: str
    assumptions: str | None = None


class PrimaryMetricsSchema(BaseModel):
    referral_growth: MetricSchema
    fragmented_departments: MetricSchema
    typical_first_appointment_wait: MetricSchema
    active_waiting_list: MetricSchema
    abandoned_booking_attempts: MetricSchema
    weekly_appointment_capacity: MetricSchema
    unknown_demand: MetricSchema


class DemandSummarySchema(BaseModel):
    visible_referrals_current: int
    visible_referrals_previous: int
    referral_growth_percent: float | None
    abandoned_booking_attempts: int
    pending_booking_attempts: int
    anonymous_reports: int
    unknown_demand: int | None
    survey_tsc_percent: float | None
    survey_udr_percent: float | None
    survey_udm_percent: float | None
    survey_sample_size: int | None
    survey_invited: int | None = None
    survey_reported_unmet_need: int | None = None
    survey_response_rate_percent: float | None = None
    evidence_status: EvidenceClassification


class EffortSummarySchema(BaseModel):
    department_id: str
    productive_hours_per_week: float | None
    administrative_hours_per_week: float | None
    recoverable_admin_hours: float | None
    hei_score: float | None
    evidence_status: EvidenceClassification


class WeeklyDemandPointSchema(BaseModel):
    week_start: str
    week_label: str
    incoming_referrals: int
    booking_attempts: int
    abandoned_attempts: int
    weekly_capacity: int
    capacity_shortage: int
    synthetic: bool


class FindingInvestigationDetail(BaseModel):
    what_is_known: list[str]
    what_is_estimated: list[str]
    what_remains_unknown: list[str]
    calculation: str
    assumptions: list[str]
    limitations: list[str]
    recommended_action: str


class FindingSchema(BaseModel):
    id: str
    university_id: str
    title: str
    description: str
    problem_type: ProblemType
    evidence_status: EvidenceClassification
    confidence: Confidence
    priority: PriorityLevel
    affected_department_ids: list[str]
    evidence_ids: list[str]
    metrics: dict[str, float | int | None]
    target_route: str
    created_at: str
    synthetic: bool
    why_attention_needed: str | None = None
    investigation: FindingInvestigationDetail | None = None


class EvidenceDetailSchema(BaseModel):
    evidence_id: str
    source: str
    metric: str
    value: float | int | None
    unit: str
    period_start: str
    period_end: str
    classification: EvidenceClassification
    confidence: Confidence
    notes: str | None = None
    synthetic: bool


class DepartmentSummarySchema(BaseModel):
    department_id: str
    department_name: str
    referral_count: int | None = None
    handoff_count: int | None = None
    weekly_capacity: int | None
    productive_hours: float | None
    administrative_hours: float | None
    current_wait_days: int | None
    backlog_requests: int | None
    survey_responses: int | None
    survey_invited: int | None
    survey_response_rate: float | None
    reported_unmet_need: int | None
    privacy_suppressed: bool
    evidence_status: EvidenceClassification


class ActionSummariesSchema(BaseModel):
    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    completed_tasks: int
    tasks: list[dict[str, Any]]


class OutcomeSummariesSchema(BaseModel):
    total_outcomes: int
    improved_count: int
    no_improvement_count: int
    worsened_count: int
    pending_count: int
    latest_outcomes: list[dict[str, Any]]


class ModuleAvailabilitySchema(BaseModel):
    demand_module: bool
    effort_module: bool
    simulator_module: bool
    ticketing_module: bool
    recovery_module: bool


class DashboardResponseSchema(BaseModel):
    university: UniversityInfo
    data_mode: DataMode
    reporting_period: ReportingPeriod
    last_data_update: str
    official_scenario: OfficialScenario
    primary_metrics: PrimaryMetricsSchema
    demand_summary: DemandSummarySchema
    effort_summary: EffortSummarySchema
    weekly_capacity_shortage: MetricSchema
    recoverable_staff_hours: MetricSchema
    historical_trend: list[WeeklyDemandPointSchema]
    priority_findings: list[FindingSchema]
    evidence_metadata: list[EvidenceDetailSchema]
    department_summaries: list[DepartmentSummarySchema]
    simulations: list[dict[str, Any]] = []
    action_summaries: ActionSummariesSchema
    outcome_summaries: OutcomeSummariesSchema
    warnings: list[str]
    module_availability: ModuleAvailabilitySchema
