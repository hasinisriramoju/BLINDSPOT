import { useState } from "react";
import { Calculator, AlertCircle } from "lucide-react";

import SimulationControls from "./SimulationControls";
import ScenarioComparison from "./ScenarioComparison";
import BacklogChart from "./BacklogChart";
import FeasibilityPanel from "./FeasibilityPanel";
import AssumptionsPanel from "./AssumptionsPanel";

import { compareScenarios } from "./api";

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

  const [error, setError] = useState("");

  const [lastInput, setLastInput] =
    useState<SimulationInput | null>(null);

  const resultsStale =
    lastInput !== null &&
    JSON.stringify(lastInput) !== JSON.stringify(input);

  async function runSimulation() {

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