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
    <div className="rounded-xl border border-slate-200 bg-white p-6">

      <h2 className="text-lg font-semibold mb-1">
        Projected Backlog Over Time
      </h2>

      <p className="text-sm text-slate-500 mb-6">
        Compare how each intervention affects outstanding requests.
      </p>

      <ResponsiveContainer width="100%" height={350}>

        <LineChart data={chartData}>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#e2e8f0"
          />

          <XAxis
            dataKey="week"
            tickFormatter={(value) => `W${value}`}
          />

          <YAxis allowDecimals={false} />

          <Tooltip />

          <Legend />

          <Line
            type="monotone"
            dataKey="do_nothing"
            name="Do Nothing"
            stroke="#64748b"
            strokeWidth={3}
          />

          <Line
            type="monotone"
            dataKey="recover_demand_only"
            name="Recover Demand Only"
            stroke="#dc2626"
            strokeWidth={3}
          />

          <Line
            type="monotone"
            dataKey="increase_capacity_only"
            name="Increase Capacity Only"
            stroke="#2563eb"
            strokeWidth={3}
          />

          <Line
            type="monotone"
            dataKey="combined"
            name="Combined Approach"
            stroke="#0d9488"
            strokeWidth={3}
          />

        </LineChart>

      </ResponsiveContainer>

    </div>
  );
}