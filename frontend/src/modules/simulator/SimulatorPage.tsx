import { useState } from "react";
import { Calculator, AlertCircle } from "lucide-react";

import SimulationControls from "./SimulationControls";
import ScenarioComparison from "./ScenarioComparison";
import BacklogChart from "./BacklogChart";
import FeasibilityPanel from "./FeasibilityPanel";
import AssumptionsPanel from "./AssumptionsPanel";

import { compareScenarios, fetchSimulatorFindings, saveScenario } from "./api";

import type {
  SimulationInput,
  SimulationResult
} from "./types";

export default function SimulatorPage() {

  const [input, setInput] = useState<SimulationInput>({
    department_id: "D001",
    strategy: "redistribute_workload",
    weekly_demand: 120,
    recovered_demand: 40,
    weeks: 4
  });

  const [result, setResult] =
    useState<SimulationResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [scenario, setScenario] = useState("combined");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const [error, setError] = useState("");

  const [lastInput, setLastInput] =
    useState<SimulationInput | null>(null);

  const resultsStale =
    lastInput !== null &&
    JSON.stringify(lastInput) !== JSON.stringify(input);

  async function persistScenario() {
    if (!lastInput || !result || resultsStale || saving || loading) return;
    setSaving(true);
    setSaveMessage("");
    try {
      const findings = await fetchSimulatorFindings();
      const finding = findings.find(f => f.department_id === lastInput.department_id);
      if (!finding) throw new Error("No validated finding for this department.");
      const saved = await saveScenario(lastInput, finding.finding_id, scenario);
      setSaveMessage(`Saved ${saved.simulation_id}. ${saved.feasible ? "Feasible" : "Not cleared for approval"}.`);
    } catch (error) {
      const detail = (error as {response?: {data?: {detail?: unknown}}})?.response?.data?.detail;
      setSaveMessage(typeof detail === "string" ? detail : error instanceof Error ? error.message : "Unable to save scenario.");
    } finally {
      setSaving(false);
    }
  }

  async function runSimulation() {
    setSaveMessage("");

    setLoading(true);
    setError("");

    try {

      const data = await compareScenarios(input);

      setResult(data);
      setLastInput({ ...input });

    } catch (error) {

      console.error(error);

      setResult(null);

      setError(
        "Unable to run simulation. Please check that the backend is running."
      );

    } finally {

      setLoading(false);

    }
  }

  return (
    <div className="space-y-6 p-6">

      <div className="flex items-start justify-between">

        <div>

          <div className="flex items-center gap-3">

            <Calculator
              size={28}
              className="text-teal-700"
            />

            <h1 className="text-3xl font-bold text-slate-900">
              Intervention Simulator
            </h1>

          </div>

          <p className="text-slate-500 mt-2">
            Compare capacity-aware interventions before
            making operational decisions.
          </p>

        </div>

        <span className="rounded-full bg-amber-100 px-3 py-1
                         text-xs font-medium text-amber-800">
          Synthetic Data
        </span>

      </div>

      <div className="rounded-xl bg-slate-900 p-6 text-white">

        <h2 className="text-lg font-semibold">
          Discovering demand is not enough.
        </h2>

        <p className="mt-2 text-slate-300">
          Recovering overlooked requests without expanding
          service capacity can increase backlogs and create
          additional pressure on support services.
        </p>

      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        <div>

          <SimulationControls
            input={input}
            onChange={setInput}
            onRun={runSimulation}
            loading={loading}
          />

        </div>

        <div className="xl:col-span-2 space-y-6">

          {error && (

            <div className="flex items-center gap-3 rounded-lg
                            border border-red-200 bg-red-50
                            p-4 text-red-700">

              <AlertCircle />

              {error}

            </div>

          )}

          {resultsStale && result && (

            <div className="rounded-lg border border-amber-200
                            bg-amber-50 p-4 text-sm text-amber-800">
              Inputs have changed. Run the simulation again
              to refresh the projections.
            </div>

          )}

          {!result && !error && (

            <div className="rounded-xl border border-dashed
                            border-slate-300 bg-white p-12
                            text-center text-slate-500">

              Configure your inputs and run a simulation
              to compare all four intervention scenarios.

            </div>

          )}

          {result && (

            <>

              <ScenarioComparison
                scenarios={result.scenarios}
              />

              <BacklogChart
                scenarios={result.scenarios}
              />

              <FeasibilityPanel result={result} />
              <div className="rounded-xl border bg-white p-4 space-y-3">
                <label htmlFor="selected-scenario" className="block font-semibold">Select scenario to save</label>
                <select id="selected-scenario" value={scenario} disabled={saving} onChange={e => {setScenario(e.target.value); setSaveMessage("");}} className="w-full rounded border p-2">
                  {result.scenarios.map(s => <option key={s.scenario} value={s.scenario}>{s.scenario.replace(/_/g, " ")}</option>)}
                </select>
                <p className="text-sm text-slate-600">Saved scenarios require operational verification before approval. Recovery costs are not established.</p>
                <button type="button" disabled={resultsStale || loading || saving} onClick={persistScenario} className="rounded bg-teal-700 px-4 py-2 text-white disabled:opacity-50">{saving ? "Saving..." : "Save simulation"}</button>
                {saveMessage && <p role="status" className="break-all text-sm">{saveMessage}</p>}
              </div>

              <AssumptionsPanel
                assumptions={result.assumptions}
              />

            </>

          )}

        </div>

      </div>

    </div>
  );
}