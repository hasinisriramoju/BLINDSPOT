import { Info } from "lucide-react";

interface Props {
  assumptions: string[];
}

export default function AssumptionsPanel({
  assumptions
}: Props) {

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">

      <div className="flex items-center gap-2 mb-4">

        <Info size={20} className="text-blue-600" />

        <h2 className="text-lg font-semibold">
          Assumptions and Limitations
        </h2>

      </div>

      <ul className="space-y-3">

        {assumptions.map((assumption, index) => (

          <li
            key={index}
            className="flex gap-3 text-sm text-slate-600"
          >
            <span className="font-semibold text-blue-600">
              {index + 1}.
            </span>

            <span>{assumption}</span>
          </li>

        ))}

      </ul>

      <div className="mt-5 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
        All projections use synthetic operational data.
        They are not verified real-world outcomes.
      </div>

    </div>
  );
}