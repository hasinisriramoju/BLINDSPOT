import { useState } from "react";

import {
  ArrowRight,
  Clock,
  AlertTriangle
} from "lucide-react";

import type { DepartmentEffort } from "./types";

interface Props {
  effort: DepartmentEffort;
  onOpenSimulator: () => void;
}

export default function RecoverableHours({
  effort,
  onOpenSimulator
}: Props) {

  const [selectedHours, setSelectedHours] =
    useState(effort.recoverable_hours ?? 0);

  const maximumHours = effort.recoverable_hours;

  const usableHours = Math.min(
    selectedHours,
    maximumHours ?? 0
  );

  const additionalSlots =
    effort.appointment_minutes &&
    effort.appointment_minutes > 0
      ? Math.floor(
          usableHours * 60 /
          effort.appointment_minutes
        )
      : null;

  const projectedCapacity =
    additionalSlots === null
      ? null
      : effort.weekly_capacity + additionalSlots;

  return (

    <div className="rounded-xl border border-slate-200 bg-white p-6">

      <div className="flex items-center gap-2">

        <Clock className="text-teal-700" />

        <h2 className="text-lg font-semibold">
          Capacity Recovery Explorer
        </h2>

      </div>

      <p className="text-sm text-slate-500 mt-2 mb-5">
        Investigate the potential impact of recovering
        administrative hours.
      </p>

      {maximumHours === null ? (

        <div className="rounded-lg bg-slate-100 p-4 text-sm">

          Recovery estimates are unavailable for this department.

        </div>

      ) : (

        <>

          <div className="grid grid-cols-2 gap-4">

            <div className="rounded-lg bg-slate-50 p-4">

              <p className="text-sm text-slate-500">
                Administrative Hours
              </p>

              <p className="text-2xl font-bold mt-2">
                {effort.administrative_hours} hrs
              </p>

            </div>

            <div className="rounded-lg bg-teal-50 p-4">

              <p className="text-sm text-slate-500">
                Maximum Recovery Potential
              </p>

              <p className="text-2xl font-bold text-teal-700 mt-2">
                {maximumHours} hrs
              </p>

            </div>

          </div>

          <div className="mt-6">

            <div className="flex justify-between mb-2">

              <label className="text-sm font-medium">
                Assumed usable recovered hours
              </label>

              <strong>{usableHours} hrs</strong>

            </div>

            <input
              type="range"
              min={0}
              max={maximumHours}
              step={1}
              value={usableHours}
              className="w-full accent-teal-600"
              onChange={(event) =>
                setSelectedHours(
                  Number(event.target.value)
                )
              }
            />

          </div>

          <div className="flex items-center justify-around mt-6">

            <div className="text-center">

              <p className="text-sm text-slate-500">
                Current Capacity
              </p>

              <p className="text-3xl font-bold mt-2">
                {effort.weekly_capacity}
              </p>

            </div>

            <ArrowRight className="text-slate-400" />

            <div className="text-center">

              <p className="text-sm text-slate-500">
                Potential Capacity
              </p>

              <p className="text-3xl font-bold text-teal-700 mt-2">
                {projectedCapacity ?? "Unknown"}
              </p>

            </div>

          </div>

          <div className="rounded-lg bg-teal-50 p-4 mt-5">

            <p className="text-sm font-medium text-teal-800">

              Additional appointments per week:
              {" "}
              {additionalSlots ?? "Unknown"}

            </p>

          </div>

          <div className="flex gap-2 rounded-lg bg-amber-50 p-4 mt-4">

            <AlertTriangle
              size={18}
              className="shrink-0 text-amber-700"
            />

            <p className="text-xs text-amber-800">
              Administrative time is not automatically wasted.
              Capacity recovery assumes the selected hours can
              safely be reassigned to appointments.
            </p>

          </div>

          <button
            type="button"
            onClick={onOpenSimulator}
            className="mt-5 w-full rounded-lg bg-accent px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-accent/90"
          >
            Test Solution in Capacity Simulator
          </button>

        </>

      )}

    </div>
  );
}