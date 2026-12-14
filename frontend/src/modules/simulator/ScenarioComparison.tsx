import type { ScenarioResult } from "./types";

interface Props {
  scenarios: ScenarioResult[];
  selectedScenario?: string;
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
    description: "No demand or capacity change.",
    style: "border-slate-300 bg-slate-50/70"
  },
  recover_demand_only: {
    title: "Recover Demand Only",
    description: "Add recovered demand; same slots.",
    style: "border-red-300 bg-red-50/70"
  },
  increase_capacity_only: {
    title: "Increase Capacity Only",
    description: "Expand slots; hold demand steady.",
    style: "border-blue-300 bg-blue-50/70"
  },
  combined: {
    title: "Combined Approach",
    description: "Expand slots and recover demand.",
    style: "border-teal-300 bg-teal-50/70"
  }
};

export default function ScenarioComparison({
  scenarios,
  selectedScenario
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
        const isSelected = selectedScenario === scenario.scenario;

        return (
          <div
            key={scenario.scenario}
            className={`rounded-xl border p-4 transition ${details.style} ${
              isSelected ? "ring-2 ring-accent" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-foreground">
                  {details.title}
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  {details.description}
                </p>
              </div>
              {isSelected && (
                <span className="rounded bg-accent px-2 py-0.5 text-[11px] font-medium text-white">
                  Selected
                </span>
              )}
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted">Projected backlog</p>
                <p className="text-3xl font-bold text-foreground tabular-nums">
                  {scenario.projected_backlog}
                </p>
              </div>
              <p
                className={`text-xs font-semibold tabular-nums ${
                  change > 0
                    ? "text-danger"
                    : change < 0
                      ? "text-accent"
                      : "text-muted"
                }`}
              >
                {change > 0 ? "+" : ""}
                {change} vs. baseline
              </p>
            </div>

            <div className="mt-3 flex justify-between border-t border-border/70 pt-2.5 text-xs text-muted">
              <span>Capacity: <strong className="text-foreground tabular-nums">{scenario.weekly_capacity}/wk</strong></span>
              <span>Recovered: <strong className="text-foreground tabular-nums">{scenario.recovered_demand}</strong></span>
            </div>

          </div>
        );
      })}

    </div>
  );
}