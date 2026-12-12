import { useEffect, useState } from "react";

import {
  Users,
  AlertCircle,
  LoaderCircle
} from "lucide-react";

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

  const [departments, setDepartments] =
    useState<Department[]>([]);

  const [efforts, setEfforts] =
    useState<DepartmentEffort[]>([]);

  const [selectedId, setSelectedId] =
    useState("D001");

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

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

        if (
          effortData.length > 0 &&
          !effortData.some(
            (item) => item.department_id === "D001"
          )
        ) {
          setSelectedId(
            effortData[0].department_id
          );
        }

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

  return (

    <div className="space-y-6 p-6">

      <div className="flex items-start justify-between">

        <div>

          <div className="flex items-center gap-3">

            <Users
              size={28}
              className="text-teal-700"
            />

            <h1 className="text-3xl font-bold">
              Human Effort Intelligence
            </h1>

          </div>

          <p className="text-slate-500 mt-2">

            Understand departmental workload,
            administrative friction and capacity recovery.

          </p>

        </div>

        <span className="rounded-full bg-amber-100
                         px-3 py-1 text-xs
                         font-medium text-amber-800">

          Synthetic Data

        </span>

      </div>

      <div className="rounded-xl bg-slate-900 p-6 text-white">

        <h2 className="text-lg font-semibold">

          Recover capacity, not just demand.

        </h2>

        <p className="text-slate-300 mt-2">

          Investigate how staff time is distributed and identify
          evidence-supported opportunities to increase service
          capacity without unnecessarily increasing workload.

        </p>

      </div>

      {loading && (

        <div className="flex items-center justify-center gap-3 p-12">

          <LoaderCircle className="animate-spin" />

          Loading departmental intelligence...

        </div>

      )}

      {error && (

        <div className="flex items-center gap-3 rounded-lg
                        bg-red-50 p-4 text-red-700">

          <AlertCircle />

          {error}

        </div>

      )}

      {!loading && !error && (

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          <div>

            <DepartmentNetwork
              departments={departments}
              efforts={efforts}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />

          </div>

          <div className="xl:col-span-2 space-y-6">

            {selectedEffort ? (

              <>

                <DepartmentDetails
                  effort={selectedEffort}
                  departmentName={departmentName}
                />

                <WorkloadChart
                  effort={selectedEffort}
                />

                <RecoverableHours
                  key={selectedEffort.department_id}
                  effort={selectedEffort}
                  onOpenSimulator={() =>
                    window.alert(
                      "Open Intervention Simulator from the navigation menu."
                    )
                  }
                />

                <ReferralPathway
                  key={selectedEffort.department_id}
                  effort={selectedEffort}
                />

                <div className="rounded-xl border border-slate-200
                                bg-white p-6">

                  <h2 className="text-lg font-semibold mb-4">

                    Assumptions and Evidence Limitations

                  </h2>

                  <ul className="space-y-3">

                    {selectedEffort.assumptions.map(
                      (assumption, index) => (

                        <li
                          key={index}
                          className="text-sm text-slate-600"
                        >

                          {index + 1}. {assumption}

                        </li>

                      )
                    )}

                  </ul>

                </div>

              </>

            ) : (

              <div className="rounded-xl border p-10
                              text-center text-slate-500">

                No workload data available for this department.

              </div>

            )}

          </div>

        </div>

      )}

    </div>
  );
}