import { AlertTriangle, CheckCircle2 } from "lucide-react";

import type { SimulationResult } from "./types";

interface Props {
  result: SimulationResult;
}

export default function FeasibilityPanel({
  result
}: Props) {

  const recoveryOnly = result.scenarios.find(
    (s) => s.scenario === "recover_demand_only"
  );

  const baseline = result.scenarios.find(
    (s) => s.scenario === "do_nothing"
  );

  const additionalBacklog =
    recoveryOnly && baseline
      ? recoveryOnly.projected_backlog -
        baseline.projected_backlog
      : 0;

  return (
    <div className="space-y-4">

      <div
        className={`rounded-xl border p-5 ${
          result.intervention_within_budget
            ? "border-teal-200 bg-teal-50"
            : "border-red-200 bg-red-50"
        }`}
      >

        <div className="flex items-center gap-2">

          {result.intervention_within_budget ? (
            <CheckCircle2 className="text-teal-700" />
          ) : (
            <AlertTriangle className="text-red-700" />
          )}

          <h3 className="font-semibold">
            {result.intervention_within_budget
              ? "Within Available Budget"
              : "Budget Constraint Detected"}
          </h3>

        </div>

        <p className="text-sm mt-2">
          {result.intervention_within_budget
            ? "The strategy satisfies the example budget. Staff availability and operational approval still require verification."
            : "The selected strategy exceeds the available budget and requires additional funding."}
        </p>

      </div>

      {additionalBacklog > 0 && (

        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5">

          <div className="flex items-center gap-2">
            <AlertTriangle className="text-amber-700" />

            <h3 className="font-semibold">
              Demand Recovery Risk
            </h3>
          </div>

          <p className="text-sm mt-2">
            Recovering demand without increasing capacity
            results in {additionalBacklog} additional
            outstanding requests compared with doing nothing.
            This creates a risk of longer appointment delays.
          </p>

        </div>

      )}

    </div>
  );
}