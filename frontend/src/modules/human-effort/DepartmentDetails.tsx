import {
  Clock,
  Users,
  CalendarDays,
  ClipboardList,
  Activity,
  Timer
} from "lucide-react";

import type { DepartmentEffort } from "./types";

interface Props {
  effort: DepartmentEffort;
  departmentName: string;
}

export default function DepartmentDetails({
  effort,
  departmentName
}: Props) {

  const metrics = [
    {
      label: "Scheduled Hours",
      value: `${effort.scheduled_hours} hrs`,
      icon: Clock
    },
    {
      label: "Productive Hours",
      value: `${effort.productive_hours} hrs`,
      icon: Activity
    },
    {
      label: "Administrative Hours",
      value: `${effort.administrative_hours} hrs`,
      icon: ClipboardList
    },
    {
      label: "Weekly Capacity",
      value: effort.weekly_capacity,
      icon: Users
    },
    {
      label: "Current Backlog",
      value: effort.backlog_requests ?? "Unknown",
      icon: CalendarDays
    },
    {
      label: "Current Wait",
      value: effort.current_wait_days === null
        ? "Unknown"
        : `${effort.current_wait_days} days`,
      icon: Timer
    }
  ];

  return (

    <div className="space-y-4">

      <div>

        <h2 className="text-xl font-semibold">
          {departmentName}
        </h2>

        <p className="text-sm text-slate-500 mt-1">
          {effort.department_id} · Week beginning {effort.week_start}
        </p>

      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">

        {metrics.map((metric) => {

          const Icon = metric.icon;

          return (

            <div
              key={metric.label}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >

              <Icon
                size={20}
                className="text-teal-700"
              />

              <p className="text-sm text-slate-500 mt-3">
                {metric.label}
              </p>

              <p className="text-2xl font-bold mt-2">
                {metric.value}
              </p>

            </div>

          );
        })}

      </div>

    </div>
  );
}