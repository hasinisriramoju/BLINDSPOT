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
    <div className="rounded-xl border border-border bg-surface p-5">

      <h2 className="text-base font-semibold text-foreground">
        All 12 University Departments
      </h2>

      <p className="mt-1 mb-4 text-xs text-muted">
        Detailed workload records exist for D001 Counselling Services; D002–D012 show synthetic baseline capacity assumptions.
      </p>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

        {departments.map((department) => {

          const effort = efforts.find(
            (item) =>
              item.department_id === department.id
          );

          const selected =
            department.id === selectedId;
          const isDetailed = department.id === "D001";

          return (

            <button
              key={department.id}
              type="button"
              onClick={() => onSelect(department.id)}
              aria-pressed={selected}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                selected
                  ? "border-accent bg-accent/5 ring-1 ring-accent"
                  : "border-border bg-surface hover:bg-background"
              }`}
            >

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-muted">
                  <Building2
                    size={14}
                    className={selected ? "text-accent" : "text-muted"}
                  />
                  {department.id}
                </span>
                <span className="rounded bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted">
                  {isDetailed ? "Detailed" : "Placeholder"}
                </span>
              </div>

              <p className="mt-2 truncate text-sm font-semibold text-foreground">
                {department.name}
              </p>

              <div className="mt-2.5 flex justify-between text-xs text-muted">
                <span>Weekly capacity</span>
                <strong className="text-foreground tabular-nums">
                  {effort?.weekly_capacity ?? "Unknown"}
                </strong>
              </div>

              <div className="mt-1 flex justify-between text-xs text-muted">
                <span>Admin hours</span>
                <strong className="text-foreground tabular-nums">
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