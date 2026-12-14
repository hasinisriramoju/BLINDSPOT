import type {
  SimulationInput,
  Strategy
} from "./types";

interface Props {
  input: SimulationInput;
  onChange: (input: SimulationInput) => void;
  onRun: () => void;
  loading: boolean;
}

export default function SimulationControls({
  input,
  onChange,
  onRun,
  loading
}: Props) {

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
          Step 1
        </p>
        <h2 className="text-lg font-semibold text-slate-900">
          Select an intervention
        </h2>

        <p className="text-sm text-slate-500">
          Choose a strategy and workload assumptions, then run the model.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">
          Capacity intervention
        </label>

        <select
          className="w-full rounded-lg border p-3"
          value={input.strategy}
          onChange={(e) =>
            onChange({
              ...input,
              strategy: e.target.value as Strategy
            })
          }
        >
          <option value="redistribute_workload">
            Redistribute workload
          </option>

          <option value="hire_additional_staff">
            Hire additional staff
          </option>

          <option value="reduce_paperwork">
            Reduce paperwork
          </option>
        </select>
      </div>

      <div>
        <div className="flex justify-between mb-2">
          <label className="text-sm font-medium">
            Assumed weekly incoming requests
          </label>

          <span className="font-semibold">
            {input.weekly_demand}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={300}
          step={5}
          value={input.weekly_demand}
          className="w-full accent-teal-600"
          onChange={(e) =>
            onChange({
              ...input,
              weekly_demand: Number(e.target.value)
            })
          }
        />

        <p className="text-xs text-slate-500">
          Scenario assumption, not measured weekly demand.
        </p>
      </div>

      <div>
        <div className="flex justify-between mb-2">
          <label className="text-sm font-medium">
            Additional recovered requests
          </label>

          <span className="font-semibold">
            {input.recovered_demand}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={200}
          step={5}
          value={input.recovered_demand}
          className="w-full accent-teal-600"
          onChange={(e) =>
            onChange({
              ...input,
              recovered_demand: Number(e.target.value)
            })
          }
        />

        <p className="text-xs text-slate-500">
          Hypothetical additional requests, not verified
          unique students.
        </p>
      </div>

      <div>
        <div className="flex justify-between mb-2">
          <label className="text-sm font-medium">
            Simulation duration
          </label>

          <span className="font-semibold">
            {input.weeks} weeks
          </span>
        </div>

        <input
          type="range"
          min={1}
          max={12}
          step={1}
          value={input.weeks}
          className="w-full accent-teal-600"
          onChange={(e) =>
            onChange({
              ...input,
              weeks: Number(e.target.value)
            })
          }
        />
      </div>

      <button
        type="button"
        onClick={onRun}
        disabled={loading}
        className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-50"
      >
        {loading ? "Running simulation..." : "Run Simulation"}
      </button>

    </div>
  );
}