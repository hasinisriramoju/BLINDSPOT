from collections import Counter

from app.modules.evidence.service import WINDOW_START, WINDOW_END, load_seed


def pct(part, whole):
    return round(part / whole * 100, 1) if whole else None


def coverage_metrics(survey):
    """TSC, UDR and UDM for the surveyed cohort of respondents who reported
    needing support. Returns (metrics, not_available_list)."""
    names = ["True Service Coverage", "Unreported Demand Rate", "Unmet Demand Metric"]

    if survey is None:
        reason = "No survey data for this department."
        return None, [{"metric": n, "reason": reason} for n in names]

    needed = survey.get("needed_support")
    requested = survey.get("requested_support")
    received = survey.get("received_support")
    unmet = survey.get("reported_unmet_need")

    if None in (needed, requested, received, unmet):
        reason = "The survey data is missing needed, requested, received or unmet counts."
        return None, [{"metric": n, "reason": reason} for n in names]

    if needed == 0:
        reason = "No respondents reported needing support, so the rates are N/A (not 0%)."
        return None, [{"metric": n, "reason": reason} for n in names]

    if requested > needed or received > requested or unmet > needed:
        reason = "The survey counts are inconsistent, so no rate is reported."
        return None, [{"metric": n, "reason": reason} for n in names]

    metrics = {
        "cohort_reporting_need": needed,
        "requested_support": requested,
        "received_support": received,
        "reported_unmet_need": unmet,
        "did_not_request": needed - requested,
        # TSC = received / needed. UDR = (needed - requested) / needed.
        # UDM = reported unmet / needed.
        "tsc_pct": pct(received, needed),
        "udr_pct": pct(needed - requested, needed),
        "udm_pct": pct(unmet, needed),
        "cohort_note": (
            "Respondents who reported needing support. This is a voluntary "
            "survey sample, not the whole student population."
        ),
    }
    return metrics, []


def access_metrics(department_id="D001"):
    bookings = [
        b for b in load_seed("booking_records")
        if b["department_id"] == department_id
        and WINDOW_START <= b["date"] <= WINDOW_END
    ]
    total = len(bookings)
    status = Counter(b["status"] for b in bookings)
    abandoned = [b for b in bookings if b["status"] == "abandoned"]

    # Abandoned attempts grouped by recorded reason; missing reason stays visible
    by_barrier = Counter(b["barrier"] or "not_recorded" for b in abandoned)

    survey = next(
        (s for s in load_seed("survey_aggregates")
         if s["department_id"] == department_id),
        None,
    )
    survey_out = None
    if survey:
        small_unmet = (
            survey["reported_unmet_need"] is not None
            and 0 < survey["reported_unmet_need"] < 10
        )
        small_resp = survey["responses"] < 10
        suppress_survey = small_resp or small_unmet
        survey_out = {
            "invited": survey["invited"],
            "responses": None if small_resp else survey["responses"],
            "response_rate_pct": None if small_resp else pct(survey["responses"], survey["invited"]),
            "reported_unmet_need": None if suppress_survey else survey["reported_unmet_need"],
            "unmet_share_of_respondents_pct": (
                None
                if suppress_survey
                else pct(survey["reported_unmet_need"], survey["responses"])
            ),
            "suppressed": suppress_survey,
        }

    coverage, not_available = coverage_metrics(survey)
    if survey and any(
        0 < survey[k] < 10
        for k in ("needed_support", "requested_support", "received_support", "reported_unmet_need")
        if survey.get(k) is not None
    ):
        coverage = None
        not_available = [
            {
                "metric": m,
                "reason": "Suppressed: cohort includes subgroup counts below 10 responses to prevent reconstruction.",
            }
            for m in ("True Service Coverage", "Unreported Demand Rate", "Unmet Demand Metric")
        ]

    return {
        "department_id": department_id,
        "period_start": WINDOW_START,
        "period_end": WINDOW_END,
        "booking_attempts": total,
        "booked": status.get("booked", 0),
        "abandoned": status.get("abandoned", 0),
        "pending": status.get("pending", 0),
        "booking_completion_rate_pct": pct(status.get("booked", 0), total),
        "abandonment_rate_pct": pct(status.get("abandoned", 0), total),
        "abandoned_by_barrier": dict(by_barrier),
        "survey": survey_out,
        "coverage": coverage,
        "not_available": not_available,
        "synthetic": True,
    }