import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";

import type { ScenarioResult } from "./types";

interface Props {
  scenarios: ScenarioResult[];
}

export default function BacklogChart({
  scenarios
}: Props) {

  if (scenarios.length === 0) {
    return null;
  }

  const chartData = scenarios[0].backlog_history.map(
    (_, index) => {

      const point: Record<string, number> = {
        week: index
      };

      scenarios.forEach((scenario) => {
        point[scenario.scenario] =
          scenario.backlog_history[index];
      });

      return point;
    }
  );

  return (
    <div className="rounded-xl border border-border bg-surface p-5">

      <h2 className="text-base font-semibold text-foreground mb-1">
        Projected Backlog Over Time
      </h2>

      <p className="text-xs text-muted mb-5">
        Conditional model estimates comparing outstanding requests over time (not observed measurements).
      </p>

      <ResponsiveContainer width="100%" height={320}>

        <LineChart data={chartData}>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#E2E8F0"
          />

          <XAxis
            dataKey="week"
            tick={{ fontSize: 12, fill: "#64748B" }}
            tickFormatter={(value) => `W${value}`}
          />

          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />

          <Tooltip />

          <Legend wrapperStyle={{ fontSize: 12 }} />

          <Line
            type="monotone"
            dataKey="do_nothing"
            name="Do Nothing"
            stroke="#64748B"
            strokeWidth={2.5}
            dot={{ r: 4 }}
            isAnimationActive={false}
          />

          <Line
            type="monotone"
            dataKey="recover_demand_only"
            name="Recover Demand Only"
            stroke="#B91C1C"
            strokeWidth={2.5}
            dot={{ r: 4 }}
            isAnimationActive={false}
          />

          <Line
            type="monotone"
            dataKey="increase_capacity_only"
            name="Increase Capacity Only"
            stroke="#487A9B"
            strokeWidth={2.5}
            dot={{ r: 4 }}
            isAnimationActive={false}
          />

          <Line
            type="monotone"
            dataKey="combined"
            name="Combined Approach"
            stroke="#168575"
            strokeWidth={2.5}
            dot={{ r: 4 }}
            isAnimationActive={false}
          />

        </LineChart>

      </ResponsiveContainer>

    </div>
  );
}