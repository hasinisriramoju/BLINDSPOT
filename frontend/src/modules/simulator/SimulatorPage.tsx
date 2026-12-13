import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";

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

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Calculator size={28} className="text-teal-700" />
            <h1 className="text-3xl font-bold text-slate-900">
              Intervention Simulator
            </h1>
          </div>
          <p className="mt-2 text-slate-500">
            Compare capacity-aware interventions and verify operational
            prerequisites before approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs text-slate-700">
            Finding {activeFindingId} · Dept {activeDept}
          </span>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
            Synthetic Data
          </span>
        </div>
      </div>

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
            Scenario comparison remains available for capacity exploration, but
            persisting a simulation for institutional approval requires a
            validated department finding (Counselling Services D001 · F001–F003).
          </p>
        </div>
      )}

      <div className="rounded-xl bg-slate-900 p-6 text-white">
        <h2 className="text-lg font-semibold">
          Discovering demand is not enough.
        </h2>
        <p className="mt-2 text-slate-300">
          Recovering overlooked requests without expanding service capacity can
          increase backlogs and create additional pressure on support services.
        </p>
      </div>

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
              <ScenarioComparison scenarios={result.scenarios} />
              <BacklogChart scenarios={result.scenarios} />
              <FeasibilityPanel result={result} />

              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                <label
                  htmlFor="selected-scenario"
                  className="block font-semibold text-slate-900"
                >
                  Select scenario to persist
                </label>
                <select
                  id="selected-scenario"
                  value={scenario}
                  disabled={saving}
                  onChange={(e) => {
                    setScenario(e.target.value);
                    setSaveMessage("");
                  }}
                  className="w-full rounded-lg border border-slate-300 p-2 text-sm"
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
                    <strong>Unknown recovery cost notice:</strong> Scenarios with
                    recovered outreach demand carry unbudgeted outreach/recovery
                    costs and cannot pass operational verification for approval.
                    Choose <em>increase capacity only</em> with a within-budget
                    strategy (e.g., <em>redistribute workload</em> or{" "}
                    <em>reduce paperwork</em>) for approvable capacity expansion.
                  </p>
                )}

                <p className="text-xs text-slate-600">
                  Projected outcomes are conditional estimates, never measured
                  clinical improvements. Administrative hours recovered do not
                  automatically convert to clinical slots without operational
                  review.
                </p>

                <button
                  type="button"
                  disabled={
                    resultsStale || loading || saving || !findingValid
                  }
                  onClick={persistScenario}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? "Saving simulation..." : "Save simulation"}
                </button>

                {saveMessage && (
                  <p role="status" className="break-all text-sm text-slate-700">
                    {saveMessage}
                  </p>
                )}
              </div>

              <AssumptionsPanel assumptions={result.assumptions} />
            </>
          )}

          {savedSim && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-teal-100 px-2 py-0.5 font-mono font-semibold text-teal-900">
                      {savedSim.simulation_id}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                      {savedSim.finding_id} · {savedSim.department_id}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 capitalize text-slate-700">
                      {(savedSim.scenario || "").replace(/_/g, " ")}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">
                    Operational Verification Review
                  </h3>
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

              <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
                {savedSim.assumptions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>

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
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs">
                  <div>
                    <p className="font-semibold text-emerald-900">
                      Operational verification recorded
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
                    <span>Proceed to Approval</span>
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
