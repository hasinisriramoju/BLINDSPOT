import { useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataModeLabel } from "@/components/ui/DataModeLabel";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDecisionContext } from "@/hooks/useDecisionContext";
import DepartmentNetwork from "./DepartmentNetwork";
import DepartmentDetails from "./DepartmentDetails";
import WorkloadChart from "./WorkloadChart";
import RecoverableHours from "./RecoverableHours";
import ReferralPathway from "./ReferralPathway";

import {
  getAllDepartmentEffort,
  getDepartments
} from "./api";

import type {
  Department,
  DepartmentEffort
} from "./types";

export default function HumanEffortPage() {

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { context, setDecisionScope, syncFromSearchParams, buildContextLink } =
    useDecisionContext();

  const urlDept = searchParams.get("department_id") ?? searchParams.get("dept");
  const urlFinding = searchParams.get("finding_id") ?? searchParams.get("finding");
  const initialDept = urlDept || context.department_id || "D001";
  const activeFinding = urlFinding || context.finding_id || "F001";

  const [departments, setDepartments] =
    useState<Department[]>([]);

  const [efforts, setEfforts] =
    useState<DepartmentEffort[]>([]);

  const [selectedId, setSelectedId] =
    useState(initialDept);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    syncFromSearchParams(searchParams);
  }, [searchParams, syncFromSearchParams]);

  useEffect(() => {

    let active = true;

    async function loadData() {

      setLoading(true);
      setError("");

      try {

        const effortData =
          await getAllDepartmentEffort();

        let departmentData: Department[];

        try {

          departmentData = await getDepartments();

        } catch {

          departmentData = effortData.map(
            (item) => ({
              id: item.department_id,
              name: item.department_id
            })
          );

        }

        if (!active) return;

        setEfforts(effortData);
        setDepartments(departmentData);

      } catch (error) {

        console.error(error);

        if (active) {

          setError(
            "Unable to load departmental workload data. Check the backend connection."
          );

        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    }

    void loadData();

    return () => {
      active = false;
    };

  }, []);

  const selectedEffort = efforts.find(
    (item) => item.department_id === selectedId
  );

  const departmentName =
    departments.find(
      (item) => item.id === selectedId
    )?.name ?? selectedId;

  const selectDepartment = (deptId: string) => {
    setSelectedId(deptId);
    setDecisionScope({ department_id: deptId });
    const next = new URLSearchParams(searchParams);
    next.set("department_id", deptId);
    setSearchParams(next, { replace: true });
  };

  return (

    <div className="mx-auto max-w-6xl space-y-6">

      <PageHeader
        title="Staff Workload"
        description="Compare clinical vs. administrative time and recoverable capacity."
        badge={<DataModeLabel mode="synthetic" />}
        actions={
          departments.length > 0 && (
            <label className="flex w-full min-w-0 items-center gap-2 text-xs text-muted sm:w-auto">
              <span className="shrink-0">Department:</span>
              <select
                aria-label="Select department for workload analysis"
                value={selectedId}
                onChange={(e) => selectDepartment(e.target.value)}
                className="min-w-0 max-w-full flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground sm:max-w-xs"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id} · {d.name}{d.id === "D001" ? " (Detailed)" : " (Baseline estimate)"}
                  </option>
                ))}
              </select>
            </label>
          )
        }
      />

      {loading && <LoadingSkeleton rows={5} />}

      {error && <ErrorState message={error} />}

      {!loading && !error && (

        <div className="space-y-6">

          {selectedEffort ? (

            <>

              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={selectedEffort.department_id === "D001" ? "success" : "warning"}>
                      {selectedEffort.department_id === "D001"
                        ? "Detailed evidence"
                        : "Baseline estimate"}
                    </Badge>
                    <Badge variant="neutral">{departmentName} ({selectedEffort.department_id})</Badge>
                  </div>
                  <span className="text-xs text-muted">
                    Finding {activeFinding}
                  </span>
                </div>
                <p className="text-sm text-foreground">
                  <strong>{selectedEffort.administrative_hours}h/wk</strong> in admin vs.{" "}
                  <strong>{selectedEffort.weekly_capacity} weekly slots</strong>
                  {selectedEffort.recoverable_hours !== null
                    ? ` · Up to ${selectedEffort.recoverable_hours}h/wk recoverable (requires clinical review).`
                    : "."}
                </p>
                {selectedEffort.scheduled_hours > 0 && (
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-muted">
                      <span>Productive ({selectedEffort.productive_hours}h) vs. Admin ({selectedEffort.administrative_hours}h)</span>
                      <span className="tabular-nums">
                        {Math.round((selectedEffort.administrative_hours / selectedEffort.scheduled_hours) * 100)}% admin
                      </span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="bg-accent"
                        style={{
                          width: `${Math.round((selectedEffort.productive_hours / selectedEffort.scheduled_hours) * 100)}%`,
                        }}
                      />
                      <div
                        className="bg-warning"
                        style={{
                          width: `${Math.round((selectedEffort.administrative_hours / selectedEffort.scheduled_hours) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </Card>

              <DepartmentDetails
                effort={selectedEffort}
                departmentName={departmentName}
              />

              <WorkloadChart
                effort={selectedEffort}
              />

              <RecoverableHours
                key={`recoverable-${selectedEffort.department_id}`}
                effort={selectedEffort}
                onOpenSimulator={() =>
                  navigate(
                    buildContextLink("/simulator", {
                      finding_id: activeFinding,
                      department_id: selectedEffort.department_id,
                    })
                  )
                }
              />

              <details className="rounded-xl border border-border bg-surface p-4">
                <summary className="cursor-pointer text-sm font-semibold text-foreground">
                  Compare all 12 departments
                </summary>
                <div className="mt-4">
                  <DepartmentNetwork
                    departments={departments}
                    efforts={efforts}
                    selectedId={selectedId}
                    onSelect={selectDepartment}
                  />
                </div>
              </details>

              <details className="rounded-xl border border-border bg-surface p-4">
                <summary className="cursor-pointer text-sm font-semibold text-foreground">
                  Handoffs, pathways &amp; assumptions ({selectedEffort.assumptions.length})
                </summary>
                <div className="mt-4 space-y-5">
                  <ReferralPathway
                    key={`pathway-${selectedEffort.department_id}`}
                    effort={selectedEffort}
                  />

                  <div className="rounded-xl border border-border bg-background/40 p-4">
                    <h3 className="mb-2 text-sm font-semibold text-foreground">
                      Assumptions and Evidence Limitations
                    </h3>
                    <ul className="list-disc space-y-1.5 pl-5 text-xs text-muted">
                      {selectedEffort.assumptions.map(
                        (assumption, index) => (
                          <li key={index}>{assumption}</li>
                        )
                      )}
                    </ul>
                  </div>
                </div>
              </details>

            </>

          ) : (

            <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
              <p className="font-semibold">
                No operational workload data exists for department {selectedId}.
              </p>
              <p className="mt-1 text-xs">
                Select a supported university department from the selector above (D001–D012) to review capacity, administrative hours, and recovery potential.
              </p>
            </div>

          )}

        </div>

      )}

    </div>
  );
}