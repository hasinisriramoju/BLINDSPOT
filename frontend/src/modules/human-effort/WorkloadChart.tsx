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
      color: "#0d9488"
    },
    {
      name: "Administrative",
      value: effort.administrative_hours,
      color: "#f59e0b"
    },
    {
      name: "Other",
      value: effort.other_hours,
      color: "#2563eb"
    },
    {
      name: "Unavailable",
      value: effort.unavailable_hours,
      color: "#94a3b8"
    }
  ];

  return (

    <div className="space-y-6">

      <div className="rounded-xl border border-slate-200 bg-white p-6">

        <h2 className="text-lg font-semibold">
          Staff Workload Distribution
        </h2>

        <p className="text-sm text-slate-500 mb-4">
          Latest complete reporting week
        </p>

        <ResponsiveContainer width="100%" height={280}>

          <PieChart>

            <Pie
              data={distribution}
              dataKey="value"
              nameKey="name"
              innerRadius={65}
              outerRadius={100}
              paddingAngle={3}
            >

              {distribution.map((item) => (

                <Cell
                  key={item.name}
                  fill={item.color}
                />

              ))}

            </Pie>

            <Tooltip />
            <Legend />

          </PieChart>

        </ResponsiveContainer>

        <div className="grid grid-cols-2 gap-4 mt-4">

          <div className="rounded-lg bg-teal-50 p-4">

            <p className="text-sm text-slate-600">
              Productive share
            </p>

            <p className="text-2xl font-semibold text-teal-700">

              {effort.productive_percentage === null
                ? "Unknown"
                : `${effort.productive_percentage}%`}

            </p>

          </div>

          <div className="rounded-lg bg-amber-50 p-4">

            <p className="text-sm text-slate-600">
              Administrative share
            </p>

            <p className="text-2xl font-semibold text-amber-700">

              {effort.administrative_percentage === null
                ? "Unknown"
                : `${effort.administrative_percentage}%`}

            </p>

          </div>

        </div>

      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">

        <h2 className="text-lg font-semibold mb-4">
          Weekly Workload Trend
        </h2>

        <ResponsiveContainer width="100%" height={320}>

          <BarChart data={effort.workload_trend}>

            <CartesianGrid strokeDasharray="3 3" />

            <XAxis
              dataKey="week_start"
              tickFormatter={(value) => value.slice(5)}
            />

            <YAxis />

            <Tooltip />
            <Legend />

            <Bar
              dataKey="productive_hours"
              name="Productive"
              stackId="workload"
              fill="#0d9488"
            />

            <Bar
              dataKey="administrative_hours"
              name="Administrative"
              stackId="workload"
              fill="#f59e0b"
            />

            <Bar
              dataKey="other_hours"
              name="Other"
              stackId="workload"
              fill="#2563eb"
            />

            <Bar
              dataKey="unavailable_hours"
              name="Unavailable"
              stackId="workload"
              fill="#94a3b8"
            />

          </BarChart>

        </ResponsiveContainer>

      </div>

    </div>
  );
}