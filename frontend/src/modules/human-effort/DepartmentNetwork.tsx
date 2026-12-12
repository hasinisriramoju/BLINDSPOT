import { Building2 } from "lucide-react";

import type {
  Department,
  DepartmentEffort
} from "./types";

interface Props {
  departments: Department[];
  efforts: DepartmentEffort[];
  selectedId: string;
  onSelect: (departmentId: string) => void;
}

export default function DepartmentNetwork({
  departments,
  efforts,
  selectedId,
  onSelect
}: Props) {

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">

      <h2 className="text-lg font-semibold">
        Department Explorer
      </h2>

      <p className="text-sm text-slate-500 mt-1 mb-5">
        Select a department to investigate its workload
        and available service capacity.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

        {departments.map((department) => {

          const effort = efforts.find(
            (item) =>
              item.department_id === department.id
          );

          const selected =
            department.id === selectedId;

          return (

            <button
              key={department.id}
              onClick={() => onSelect(department.id)}
              aria-pressed={selected}
              className={`rounded-xl border p-4 text-left
                transition-colors ${
                  selected
                    ? "border-teal-600 bg-teal-50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
            >

              <Building2
                size={20}
                className={
                  selected
                    ? "text-teal-700"
                    : "text-slate-500"
                }
              />

              <p className="font-semibold text-sm mt-3">
                {department.name}
              </p>

              <p className="text-xs text-slate-500 mt-1">
                {department.id}
              </p>

              <div className="flex justify-between mt-3 text-xs">

                <span>Weekly capacity</span>

                <strong>
                  {effort?.weekly_capacity ?? "Unknown"}
                </strong>

              </div>

              <div className="flex justify-between mt-2 text-xs">

                <span>Admin hours</span>

                <strong>
                  {effort?.administrative_hours ?? "Unknown"}
                </strong>

              </div>

            </button>
          );
        })}

      </div>

    </div>
  );
}