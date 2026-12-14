import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";

import { DataModeLabel } from "@/components/ui/DataModeLabel";
import { PageHeader } from "@/components/ui/PageHeader";
import { extractApiError } from "@/services/api";
import { useDecisionContext } from "@/hooks/useDecisionContext";
import SimulationControls from "./SimulationControls";
import ScenarioComparison from "./ScenarioComparison";
import BacklogChart from "./BacklogChart";
import FeasibilityPanel from "./FeasibilityPanel";
import AssumptionsPanel from "./AssumptionsPanel";

import {
  compareScenarios,
  fetchSimulatorFindings,
  getPersistedSimulation,
  saveScenario,
  verifyPersistedSimulation,
} from "./api";

import type {
  PersistedSimulation,
  SimulationInput,
  SimulationResult,
  Strategy,
} from "./types";

const VALID_STRATEGIES = new Set<string>([
  "redistribute_workload",
  "hire_additional_staff",
  "reduce_paperwork",
]);

export default function SimulatorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { context, syncFromSearchParams, updateDecisionContext, buildContextLink } =
    useDecisionContext();

  const urlDept =
    searchParams.get("department_id") ?? searchParams.get("dept");
  const urlFinding =
    searchParams.get("finding_id") ?? searchParams.get("finding");
  const urlSimId = searchParams.get("simulation_id");
  const urlStrategy = searchParams.get("strategy");
  const urlScenario = searchParams.get("scenario");

  const activeDept = urlDept || context.department_id || "D001";
  const activeFindingId = urlFinding || context.finding_id || "F001";
  const persistedSimId = urlSimId || context.simulation_id || null;

  const initialStrategy: Strategy =
    urlStrategy && VALID_STRATEGIES.has(urlStrategy)
      ? (urlStrategy as Strategy)
      : context.strategy && VALID_STRATEGIES.has(context.strategy)
      ? (context.strategy as Strategy)
      : "redistribute_workload";

  const [input, setInput] = useState<SimulationInput>({
    department_id: activeDept,
    strategy: initialStrategy,
    weekly_demand: 120,
    recovered_demand: 20,
    weeks: 4,
  });

  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [scenario, setScenario] = useState(
    urlScenario || context.scenario || "increase_capacity_only"
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [savedSim, setSavedSim] = useState<PersistedSimulation | null>(null);

  const [confirmPrereq, setConfirmPrereq] = useState(false);
  const [confirmAssumptions, setConfirmAssumptions] = useState(false);
  const [verificationNotes, setVerificationNotes] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [validatedFindings, setValidatedFindings] = useState<
    { finding_id: string; department_id: string; title: string; summary?: string }[]
  >([]);
  const [findingsLoaded, setFindingsLoaded] = useState(false);
  const [error, setError] = useState("");
  const [lastInput, setLastInput] = useState<SimulationInput | null>(null);

  useEffect(() => {
    syncFromSearchParams(searchParams);
  }, [searchParams, syncFromSearchParams]);

  const effectiveInput: SimulationInput =
    input.department_id === activeDept
      ? input
      : { ...input, department_id: activeDept };

  useEffect(() => {
    let active = true;
    fetchSimulatorFindings(activeDept)
      .then((rows) => {
        if (!active) return;
        setValidatedFindings(rows);
        setFindingsLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setValidatedFindings([]);
        setFindingsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [activeDept]);

  // Restore saved simulation on refresh / deep link
  useEffect(() => {
    if (!persistedSimId) return;
    let active = true;
    getPersistedSimulation(persistedSimId)
      .then((sim) => {
        if (!active) return;
        if (sim.department_id === activeDept) {
          setSavedSim(sim);
          if (sim.operational_review?.verification_notes) {
            setVerificationNotes(sim.operational_review.verification_notes);
          }
          if (sim.operationally_verified) {
            setConfirmPrereq(true);
            setConfirmAssumptions(true);
          }
        }
      })
      .catch(() => {
        // Invalid or deleted simulation_id stays null cleanly
      });
    return () => {
      active = false;
    };
  }, [persistedSimId, activeDept]);

  const matchingFinding = validatedFindings.find(
    (f) => f.finding_id === activeFindingId && f.department_id === activeDept
  );
  const departmentSupported = findingsLoaded && validatedFindings.length > 0;
  const findingValid = Boolean(matchingFinding);

  const resultsStale =
    lastInput !== null &&
    JSON.stringify(lastInput) !== JSON.stringify(effectiveInput);

  async function runSimulation() {
    setSaveMessage("");
    setVerifyError(null);
    setLoading(true);
    setError("");

    try {
      const data = await compareScenarios(effectiveInput);
      setResult(data);
      setLastInput({ ...effectiveInput });
    } catch (err) {
      setResult(null);
      setError(
        extractApiError(err).detail ||
          "Unable to run simulation. Check that the department and inputs are valid."
      );
    } finally {
      setLoading(false);
    }
  }

  async function persistScenario() {
    if (!lastInput || !result || resultsStale || saving || loading) return;
    setSaving(true);
    setSaveMessage("");
    setVerifyError(null);
    try {
      if (!matchingFinding) {
        throw new Error(
          `Finding ${activeFindingId} is not validated for department ${activeDept}.`
        );
      }
      const saved = await saveScenario(
        lastInput,
        matchingFinding.finding_id,
        scenario
      );
      setSavedSim(saved);
      setConfirmPrereq(false);
      setConfirmAssumptions(false);
      setVerificationNotes("");

      updateDecisionContext({
        finding_id: saved.finding_id,
        department_id: saved.department_id,
        strategy: String(saved.strategy),
        scenario: saved.scenario,
        simulation_id: saved.simulation_id,
        intervention_id: null,
        task_id: null,
        outcome_id: null,
      });

      const next = new URLSearchParams(searchParams);
      next.set("finding_id", saved.finding_id);
      next.set("department_id", saved.department_id);
      next.set("simulation_id", saved.simulation_id);
      next.set("strategy", String(saved.strategy));
      if (saved.scenario) next.set("scenario", saved.scenario);
      setSearchParams(next, { replace: true });

      setSaveMessage(
        `Saved ${saved.simulation_id}. Explicit operational verification is required before institutional approval.`
      );
    } catch (err) {
      setSaveMessage(extractApiError(err).detail);
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifySimulation() {
    if (!savedSim || verifying) return;
    setVerifyError(null);
    setVerifying(true);
    try {
      const verified = await verifyPersistedSimulation(savedSim.simulation_id, {
        confirm_prerequisites: confirmPrereq,
        confirm_assumptions: confirmAssumptions,
        verification_notes: verificationNotes.trim(),
        expected_strategy: String(savedSim.strategy),
        expected_scenario: savedSim.scenario,
        expected_weekly_capacity: savedSim.projected_weekly_capacity,
        expected_projected_backlog: savedSim.projected_backlog,
      });
      setSavedSim(verified);
      updateDecisionContext({
        simulation_id: verified.simulation_id,
        strategy: String(verified.strategy),
        scenario: verified.scenario,
      });
    } catch (err) {
      setVerifyError(extractApiError(err).detail);
    } finally {
      setVerifying(false);
    }
  }

  const step1Done = Boolean((result && !resultsStale) || (savedSim && !resultsStale));
  const step4Done = Boolean(savedSim);
  const step5Verified = Boolean(savedSim?.operationally_verified && savedSim?.feasible);
  const step5Blocked = Boolean(
    savedSim && (savedSim.within_budget === false || savedSim.recovery_cost_unknown)
  );

  const simulatorSteps = [
    {
      num: 1,
      label: "Select intervention",
      status: step1Done ? "done" : "current",
    },
    {
      num: 2,
      label: "Review assumptions",
      status: step1Done ? "done" : "pending",
    },
    {
      num: 3,
      label: "Compare outcomes",
      status: step1Done ? "done" : "pending",
    },
    {
      num: 4,
      label: "Save simulation",
      status: step4Done ? "done" : resultsStale ? "blocked" : step1Done ? "current" : "pending",
    },
    {
      num: 5,
      label: "Verify feasibility",
      status: step5Verified
        ? "done"
        : step5Blocked
        ? "blocked"
        : step4Done
        ? "current"
        : "pending",
    },
    {
      num: 6,
      label: "Proceed to approval",
      status: step5Verified ? "current" : "pending",
    },
  ] as const;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Test a Solution"
        description="Compare intervention options, verify operational feasibility, and prepare an accountable action."
        badge={<DataModeLabel mode="synthetic" />}
        actions={
          <span className="rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs text-muted">
            {activeDept} · Finding {activeFindingId}
          </span>
        }
      />

      <nav
        aria-label="Simulation workflow steps"
        className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface p-3 sm:grid-cols-3 lg:grid-cols-6"
      >
        {simulatorSteps.map((s) => (
          <div
            key={s.num}
            className={`rounded-lg border px-2.5 py-2 text-xs ${
              s.status === "done"
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                : s.status === "blocked"
                ? "border-rose-200 bg-rose-50/70 text-rose-900"
                : s.status === "current"
                ? "border-accent bg-accent/10 font-semibold text-foreground"
                : "border-border bg-background/40 text-muted"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono text-[11px] font-semibold">Step {s.num}</span>
              {s.status === "done" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : s.status === "blocked" ? (
                <AlertTriangle className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
              ) : null}
            </div>
            <p className="mt-0.5 truncate">{s.label}</p>
          </div>
        ))}
      </nav>

      {findingsLoaded && (!departmentSupported || !findingValid) && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-semibold">
            {!departmentSupported
              ? `No validated findings or intervention options exist for department ${activeDept}.`
              : `Finding ${activeFindingId} is not valid for department ${activeDept}.`}
          </p>
          <p className="mt-1 text-xs">
            Exploration stays available, but saving for approval requires a validated finding (D001 · F001–F003).
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div>
          <SimulationControls
            input={effectiveInput}
            onChange={(nextInput) => {
              setInput(nextInput);
              setSaveMessage("");
            }}
            onRun={runSimulation}
            loading={loading}
          />
        </div>

        <div className="space-y-6 xl:col-span-2">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
            >
              <AlertCircle className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {resultsStale && result && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Inputs have changed. Run the simulation again before saving or
              verifying projections.
            </div>
          )}

          {!result && !error && !savedSim && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
              Configure your inputs and run a simulation to compare all four
              intervention scenarios.
            </div>
          )}

          {result && (
            <>
              <AssumptionsPanel stepLabel="Step 2" assumptions={result.assumptions} />

              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    Step 3 · Compare projected outcomes
                  </h2>
                  <span className="text-[11px] text-muted">
                    Conditional estimates only — never measured institutional outcomes
                  </span>
                </div>
                <ScenarioComparison scenarios={result.scenarios} selectedScenario={scenario} />
                <BacklogChart scenarios={result.scenarios} />
                <FeasibilityPanel result={result} />
              </section>

              <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="selected-scenario"
                    className="font-semibold text-foreground text-sm"
                  >
                    Step 4 · Save the simulation
                  </label>
                  <span className="text-[11px] text-muted">
                    Select one scenario below to persist
                  </span>
                </div>
                <select
                  id="selected-scenario"
                  value={scenario}
                  disabled={saving}
                  onChange={(e) => {
                    setScenario(e.target.value);
                    setSaveMessage("");
                  }}
                  className="w-full rounded-lg border border-border bg-surface p-2 text-sm"
                >
                  {result.scenarios.map((s) => (
                    <option key={s.scenario} value={s.scenario}>
                      {s.scenario.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>

                {(scenario === "combined" ||
                  scenario === "recover_demand_only") && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Blocked in Step 5 unless costed:</strong> Outreach/recovery costs are unknown/unbudgeted. Select <em>increase capacity only</em> with a within-budget strategy (e.g., Redistribute workload) to clear approval.
                  </p>
                )}

                {!result.intervention_within_budget && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                    <strong>Blocked by budget ceiling:</strong> Select a within-budget strategy in Step 1 (such as <em>Redistribute workload</em>) before saving for approval.
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    resultsStale || loading || saving || !findingValid
                  }
                  onClick={persistScenario}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
                >
                  {saving ? "Saving simulation..." : "Save simulation"}
                </button>

                {resultsStale && (
                  <p className="text-xs text-amber-800">
                    Save disabled because Step 1 inputs changed. Click <strong>Run Simulation</strong> first.
                  </p>
                )}

                {saveMessage && (
                  <p role="status" className="break-all text-sm text-slate-700">
                    {saveMessage}
                  </p>
                )}
              </div>
            </>
          )}

          {savedSim && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="text-base font-semibold capitalize text-foreground">
                    Step 5 · Verify operational feasibility · {(savedSim.scenario || "").replace(/_/g, " ")}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="rounded bg-background px-2 py-0.5 font-mono">
                      Ref {savedSim.simulation_id}
                    </span>
                    <span className="font-mono">
                      {savedSim.finding_id} · {savedSim.department_id}
                    </span>
                  </div>
                </div>

                {savedSim.operationally_verified && savedSim.feasible ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Operationally Verified · Cleared for Approval
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Awaiting Operational Verification
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <p className="text-slate-500">Projected Capacity</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {savedSim.projected_weekly_capacity} slots/wk
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <p className="text-slate-500">Projected Wait Proxy</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {savedSim.projected_wait_days ?? "N/A"} days
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <p className="text-slate-500">Projected Backlog</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {savedSim.projected_backlog ?? "N/A"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <p className="text-slate-500">Budget &amp; Costs</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {savedSim.within_budget === false
                      ? "Over budget"
                      : savedSim.recovery_cost_unknown
                      ? "Recovery cost unknown"
                      : `Within budget (${savedSim.estimated_cost})`}
                  </p>
                </div>
              </div>

              <details className="rounded-lg border border-border bg-background/40 px-3.5 py-2.5 text-xs text-muted">
                <summary className="cursor-pointer font-medium text-foreground">
                  Review saved scenario assumptions &amp; cost scope ({savedSim.assumptions.length})
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {savedSim.assumptions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </details>

              {verifyError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {verifyError}
                </div>
              )}

              {!(savedSim.operationally_verified && savedSim.feasible) ? (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  {(savedSim.within_budget === false || savedSim.recovery_cost_unknown) && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                      <strong>Why Step 6 is blocked:</strong>{' '}
                      {savedSim.within_budget === false
                        ? 'Strategy exceeds departmental budget. Pick Redistribute workload in Step 1, re-run, and save again.'
                        : 'Recovery/outreach cost is unbudgeted. Pick Increase capacity only in Step 4 and save again.'}
                    </div>
                  )}

                  <label className="flex items-start gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={confirmPrereq}
                      onChange={(e) => setConfirmPrereq(e.target.checked)}
                      className="mt-0.5 accent-teal-700"
                    />
                    <span>
                      I have reviewed the staffing, budget, and operational
                      prerequisites for {savedSim.department_id}.
                    </span>
                  </label>

                  <label className="flex items-start gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={confirmAssumptions}
                      onChange={(e) => setConfirmAssumptions(e.target.checked)}
                      className="mt-0.5 accent-teal-700"
                    />
                    <span>
                      I confirm the stated model assumptions and understand
                      potential administrative savings require qualified scheduling
                      capacity.
                    </span>
                  </label>

                  <div>
                    <label
                      htmlFor="verification-notes"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Operational verification notes (required, min 5 characters)
                    </label>
                    <textarea
                      id="verification-notes"
                      rows={2}
                      value={verificationNotes}
                      onChange={(e) => setVerificationNotes(e.target.value)}
                      placeholder="Document capacity sign-off and staffing readiness for leadership approval."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={
                        verifying ||
                        !confirmPrereq ||
                        !confirmAssumptions ||
                        verificationNotes.trim().length < 5
                      }
                      onClick={handleVerifySimulation}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>
                        {verifying
                          ? "Verifying on server..."
                          : "Verify Operationally"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-200 px-3.5 py-2 text-xs font-medium text-slate-500"
                    >
                      <span>Step 6 · Review and approve intervention</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs">
                  <div>
                    <p className="font-semibold text-emerald-900">
                      Step 6 Ready · Operational verification recorded
                      {savedSim.operational_review?.reviewer_name
                        ? ` by ${savedSim.operational_review.reviewer_name}`
                        : ""}
                    </p>
                    <p className="mt-0.5 text-emerald-800">
                      {savedSim.operational_review?.verification_notes}
                    </p>
                  </div>

                  <Link
                    to={buildContextLink("/ticketing", {
                      finding_id: savedSim.finding_id,
                      department_id: savedSim.department_id,
                      simulation_id: savedSim.simulation_id,
                      strategy: String(savedSim.strategy),
                      scenario: savedSim.scenario,
                    })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <span>Review and approve intervention</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
