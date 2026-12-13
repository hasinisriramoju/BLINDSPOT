import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";

import type { DepartmentEffort } from "./types";

interface Props {
  effort: DepartmentEffort;
}

export default function WorkloadChart({
  effort
}: Props) {

  const distribution = [
    {
      name: "Productive",
      value: effort.productive_hours,
      color: "#168575"
    },
    {
      name: "Administrative",
      value: effort.administrative_hours,
      color: "#B45309"
    },
    {
      name: "Other",
      value: effort.other_hours,
      color: "#487A9B"
    },
    {
      name: "Unavailable",
      value: effort.unavailable_hours,
      color: "#94A3B8"
    }
  ];

  return (

    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

      <div className="rounded-xl border border-border bg-surface p-5">

        <h2 className="text-base font-semibold text-foreground">
          Staff Workload Distribution
        </h2>

        <p className="mt-0.5 mb-4 text-xs text-muted">
          Latest complete reporting week (hours per week)
        </p>

        <ResponsiveContainer width="100%" height={250}>

          <PieChart>

            <Pie
              data={distribution}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={90}
              paddingAngle={3}
              isAnimationActive={false}
            >

              {distribution.map((item) => (

                <Cell
                  key={item.name}
                  fill={item.color}
                />

              ))}

            </Pie>

            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />

          </PieChart>

        </ResponsiveContainer>

        <div className="mt-4 grid grid-cols-2 gap-3">

          <div className="rounded-lg border border-border bg-background/60 p-3">

            <p className="text-xs text-muted">
              Productive share
            </p>

            <p className="mt-0.5 text-xl font-semibold text-accent tabular-nums">

              {effort.productive_percentage === null
                ? "Unknown"
                : `${effort.productive_percentage}%`}

            </p>

          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">

            <p className="text-xs text-muted">
              Administrative share
            </p>

            <p className="mt-0.5 text-xl font-semibold text-warning tabular-nums">

              {effort.administrative_percentage === null
                ? "Unknown"
                : `${effort.administrative_percentage}%`}

            </p>

          </div>

        </div>

      </div>

      <div className="rounded-xl border border-border bg-surface p-5">

        <h2 className="text-base font-semibold text-foreground">
          Weekly Workload Trend
        </h2>

        <p className="mt-0.5 mb-4 text-xs text-muted">
          Staff hours by week ({effort.department_id})
        </p>

        <ResponsiveContainer width="100%" height={290}>

          <BarChart data={effort.workload_trend}>

            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />

            <XAxis
              dataKey="week_start"
              tick={{ fontSize: 12, fill: "#64748B" }}
              tickFormatter={(value) => value.slice(5)}
            />

            <YAxis tick={{ fontSize: 12, fill: "#64748B" }} />

            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />

            <Bar
              dataKey="productive_hours"
              name="Productive"
              stackId="workload"
              fill="#168575"
              isAnimationActive={false}
            />

            <Bar
              dataKey="administrative_hours"
              name="Administrative"
              stackId="workload"
              fill="#B45309"
              isAnimationActive={false}
            />

            <Bar
              dataKey="other_hours"
              name="Other"
              stackId="workload"
              fill="#487A9B"
              isAnimationActive={false}
            />

            <Bar
              dataKey="unavailable_hours"
              name="Unavailable"
              stackId="workload"
              fill="#94A3B8"
              isAnimationActive={false}
            />

          </BarChart>

        </ResponsiveContainer>

      </div>

    </div>
  );
}