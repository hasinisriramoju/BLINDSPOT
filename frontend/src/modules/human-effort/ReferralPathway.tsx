import { useState } from "react";

import {
  Network,
  ChevronDown,
  ChevronUp
} from "lucide-react";

import type { DepartmentEffort } from "./types";

interface Props {
  effort: DepartmentEffort;
}

export default function ReferralPathway({
  effort
}: Props) {

  const [expanded, setExpanded] =
    useState<string | null>("handoffs");

  const investigations = [
    {
      id: "handoffs",
      title: "Departmental Handoffs",
      value: effort.handoff_count,
      description:
        "Investigate transfers between university support departments.",
      requiredEvidence:
        "Origin department, destination department and linked referral events."
    },
    {
      id: "delays",
      title: "Handoff Delays",
      value: effort.handoff_delay_hours,
      description:
        "Investigate delays between referral and departmental acceptance.",
      requiredEvidence:
        "Referral timestamps and handoff acceptance timestamps."
    },
    {
      id: "duplicates",
      title: "Duplicated Administrative Tasks",
      value: effort.duplicate_task_count,
      description:
        "Investigate potentially repeated administrative activities.",
      requiredEvidence:
        "Linked task identifiers, task types and process histories."
    }
  ];

  return (

    <div className="rounded-xl border border-slate-200 bg-white p-6">

      <div className="flex items-center gap-2">

        <Network className="text-teal-700" />

        <h2 className="text-lg font-semibold">
          Departmental Pathway Investigation
        </h2>

      </div>

      <p className="text-sm text-slate-500 mt-2 mb-5">

        Explore operational friction and supporting evidence.

      </p>

      <div className="space-y-3">

        {investigations.map((item) => (

          <div
            key={item.id}
            className="rounded-lg border border-slate-200"
          >

            <button
              aria-expanded={expanded === item.id}
              onClick={() =>
                setExpanded(
                  expanded === item.id
                    ? null
                    : item.id
                )
              }
              className="flex items-center justify-between
                         w-full p-4 text-left"
            >

              <div>

                <p className="font-medium text-sm">
                  {item.title}
                </p>

                <p className="text-xs text-slate-500 mt-1">
                  {item.value === null
                    ? "Insufficient evidence"
                    : item.value}
                </p>

              </div>

              {expanded === item.id
                ? <ChevronUp size={18} />
                : <ChevronDown size={18} />}

            </button>

            {expanded === item.id && (

              <div className="border-t p-4 space-y-3">

                <p className="text-sm text-slate-600">
                  {item.description}
                </p>

                <p className="text-sm font-medium">
                  Required evidence
                </p>

                <p className="text-sm text-slate-500">
                  {item.requiredEvidence}
                </p>

                {item.value === null && (

                  <div className="rounded-lg bg-amber-50 p-3
                                  text-xs text-amber-800">

                    The current dataset does not establish
                    this metric. No unsupported estimate
                    has been generated.

                  </div>

                )}

              </div>

            )}

          </div>

        ))}

      </div>

    </div>
  );
}