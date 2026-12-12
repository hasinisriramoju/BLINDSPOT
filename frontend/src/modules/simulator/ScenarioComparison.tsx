import type { ScenarioResult } from "./types";

interface Props {
  scenarios: ScenarioResult[];
}

const scenarioDetails: Record<
  string,
  {
    title: string;
    description: string;
    style: string;
  }
> = {

  do_nothing: {
    title: "Do Nothing",
    description: "Maintain current demand and capacity.",
    style: "border-slate-300 bg-slate-50"
  },

  recover_demand_only: {
    title: "Recover Demand Only",
    description: "Recover demand without adding capacity.",
    style: "border-red-300 bg-red-50"
  },

  increase_capacity_only: {
    title: "Increase Capacity Only",
    description: "Expand capacity without recovering demand.",
    style: "border-blue-300 bg-blue-50"
  },

  combined: {
    title: "Combined Approach",
    description: "Expand capacity and recover demand.",
    style: "border-teal-300 bg-teal-50"
  }
};

export default function ScenarioComparison({
  scenarios
}: Props) {

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

      {scenarios.map((scenario) => {

        const details = scenarioDetails[scenario.scenario] ?? {
          title: scenario.scenario,
          description: "",
          style: "border-slate-300 bg-slate-50"
        };

        const change =
          scenario.projected_backlog -
          scenario.initial_backlog;

        return (
          <div
            key={scenario.scenario}
            className={`rounded-xl border p-5 ${details.style}`}
          >

            <h3 className="font-semibold text-slate-900">
              {details.title}
            </h3>

            <p className="text-sm text-slate-600 mt-1">
              {details.description}
            </p>

            <p className="text-sm text-slate-500 mt-5">
              Projected backlog
            </p>

            <p className="text-4xl font-bold text-slate-900">
              {scenario.projected_backlog}
            </p>

            <p
              className={`text-sm mt-2 font-medium ${
                change > 0
                  ? "text-red-700"
                  : change < 0
                    ? "text-teal-700"
                    : "text-slate-600"
              }`}
            >
              {change > 0 ? "+" : ""}
              {change} requests from baseline
            </p>

            <div className="border-t mt-4 pt-4 space-y-2">

              <div className="flex justify-between text-sm">
                <span>Weekly capacity</span>
                <strong>{scenario.weekly_capacity}</strong>
              </div>

              <div className="flex justify-between text-sm">
                <span>Recovered requests</span>
                <strong>{scenario.recovered_demand}</strong>
              </div>

            </div>

          </div>
        );
      })}

    </div>
  );
}