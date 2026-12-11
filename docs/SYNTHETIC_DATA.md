# BLINDSPOT Canonical Synthetic Data & Metric Definitions (`docs/SYNTHETIC_DATA.md`)

**Source of Truth**: `data/seed/*.json`, deterministically generated with `seed=78` by `scripts/generate_blindspot.py` (see also `docs/DATA_SPECIFICATION.md`).  
All operational records carry `"synthetic": true`. Never claim real university data.

---

## 1. Authoritative Dataset vs. Master Specification Discrepancies

Per team rules, **`data/seed/*.json` is the implementation source of truth**. The Master Specification / Phase 3 prompt contains illustrative figures that differ from the generated seed files. Do **not** silently alter either; both are documented explicitly below:

| Metric / Entity | Master Spec / Prompt Illustrative Value | Authoritative `data/seed/*.json` Value |
|---|---|---|
| Reporting window & referrals | `50/wk` previous → `70/wk` current (`+40%`), 6-wk trend `[50,52,57,61,65,70]` | **30-day windows** in `referrals.json`: `500` previous (`2026-10-11`..`2026-11-09`) → `700` current (`2026-11-10`..`2026-12-09`) for `D001` (`+40%`) |
| Weekly appointment capacity (`D001`) | `60 slots/week` (`45-min` appointments) | **`100 slots/week`** (`5` counsellors × `10` productive hrs = `50` hrs @ **`30-min`** appointments) across 4 complete weeks in `service_capacity.json` & `staff_workload.json` |
| Active waiting list / backlog (`D001`) | `150` waiting list | **`300` `backlog_requests`** per week in `service_capacity.json` (`ceil(300 / 100 * 7) = 21` days) |
| Unmet / friction signals (`D001`) | `40` verified unmet requests outside queue | **`240` `abandoned`** booking attempts + **`40` `pending`** + `420` `booked` (median `21` days) in `booking_records.json`; **`180` anonymous reports** in `student_feedback.json` |
| Duplicate admin tasks & recovery | `60` tasks/wk × `15 min` = `15` hrs/wk → `+20` slots | `40` admin hrs/wk; `redistribute_workload` recovers **`20` admin hrs/wk** → `+40` slots (`140` slots/wk, proxy wait `15` days) in `intervention_options.json` |
| Survey demonstration cohort | `500` reporting need, `100` requested, `90` supported (`TSC=18%`, `UDR=80%`, `UDM=82%`) | `survey_aggregates.json`: `D001` has `400` invited, `72` responses (`18%`), `60` `needed_support`, `20` `requested_support`, `11` `received_support`, `49` `reported_unmet_need` (satisfying `0 <= received_support <= requested_support <= needed_support <= responses <= invited` and `reported_unmet_need = needed_support - received_support` under the assumption that all respondents needing support are either adequately supported or have unmet needs); `D009` has `200` invited, `10` responses (`5%`), `4` needed, `3` requested, `3` received, `1` unmet need |
| Department names (`D001`–`D012`) | `01 Academic support` ... `10 Counselling` | `university.json`: `D001 Counselling Services`, `D002 Academic Support`, `D003 Student Affairs`, `D004 Disability Support`, `D005 Financial Aid`, `D006 Campus Health`, `D007 Career Services`, `D008 Residential Services`, `D009 International Student Support`, `D010 Student Welfare`, `D011 Accessibility Services`, `D012 Peer Support Services` |
| Tail days in reporting period | 6 full weeks | `4` complete 7-day weeks (`2026-11-10`, `11-17`, `11-24`, `12-01`); last 2 days (`Dec 8–9`) have no workload rows and **must not be extrapolated** |

---

## 2. Exact Metric Definitions & Formulas

1. **Referral Growth (%)** *(Period-based count — `D001` scope)*:
   $$\text{Referral Growth} = \frac{\text{current\_referrals} - \text{previous\_referrals}}{\text{previous\_referrals}} \times 100$$
   - If `previous_referrals == 0`, return `null` (never divide by zero).
   - **Population & Period Scope**: All `1,200` rows in `referrals.json` belong exclusively to `D001` (`Counselling Services`) across two equal 30-day windows: previous `2026-10-11`–`2026-11-09` (`500`) vs. current `2026-11-10`–`2026-12-09` (`700`) → `+40%`. This department-level growth must **not** be misrepresented as a university-wide multi-department sum; other 11 departments report `Unknown` referral growth until departmental referral records are supplied.
2. **First-Appointment Waiting Time (days)** *(Period-based median)*:
   - Median of `wait_days` across completed (`status == 'booked'`) records with non-null `wait_days`.
   - Seed `D001`: median of `420` booked records = **`21` days** (`105` @ 14d, `210` @ 21d, `105` @ 28d).
   - Operational interpretation note: The official challenge brief states a "typical 3-week wait" (`21 days`); interpreting this as the median completed wait is our transparent operational convention.
   - Track unresolved `pending` / queue backlog separately; never mix queue age with completed wait.
3. **Active Waiting List** *(Point-in-time / weekly snapshot)*:
   - Unique unresolved eligible requests already in the active queue (`backlog_requests = 300` in `D001` `service_capacity.json`). Never present a current snapshot as historical history when historical snapshots are absent.
4. **Verified Unmet Demand** *(Module 03 — Period-based)*:
   - Consumed from Module 03 validated findings (`evidence_inputs.json` deduplicates `E001`/`E003` by `source_record_key` -> `240` abandoned attempts; flags `E004` `190` conflict). Disjoint from active queue and never summed with `180` anonymous reports or survey cohorts.
5. **Weekly Appointment Capacity** *(Weekly capacity)*:
   - Available first-appointment slots (`weekly_capacity = 100` for `D001`), derived from `productive_hours * 60 / appointment_minutes` (`50 * 60 / 30 = 100`), **not** total scheduled working hours (`40 * 5 = 200`).
6. **Capacity Shortage & Capacity Pressure**:
   - $\text{Capacity Shortage} = \max(0, \text{incoming\_weekly\_requests} - \text{weekly\_capacity})$
   - $\text{Capacity Pressure} = \text{incoming\_weekly\_requests} / \text{weekly\_capacity}$ (returns `null` if `weekly_capacity == 0` or missing).
7. **TSC, UDR, UDM, and HEI**:
   - Consumed from Module 02/03 (`TSC`, `UDR`, `UDM`) and Module 04 (`HEI = 0.25H + 0.25D + 0.25T + 0.25R`) rather than duplicated in Module 01.
   - Zero survey respondents or zero feedback submissions -> survey metrics return `null` (`Unknown` / `Unavailable`), never `0`.
8. **Silent / Unobserved Demand**:
   - Always `null` (`Unknown` in UI), never `0`.

---

## 3. Isolated Test Fixtures (`data/seed/fixtures/`)

- `workflow_scenarios.json` — 4 independent alternate post-intervention scenarios (`improved`, `no_improvement`, `worsened`, `pending`) for Member 4 testing.
- `platform_negative_cases.json` — 13 negative edge-case fixtures (`NEG-01`..`NEG-13`): duplicate operational keys, repeated attempts, resolved prior failures, ambiguous abandoned forms, legitimate clinical safety handoffs, missing capacity, missing timestamps, zero previous referrals, zero/incomplete anonymous feedback, `<10` privacy suppression, failed intervention, and insufficient post-intervention evidence.
- **Rule**: Fixtures in `data/seed/fixtures/` must **never** be auto-loaded into live runtime tables.
