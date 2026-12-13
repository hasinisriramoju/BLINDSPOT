import { Info } from "lucide-react";

interface Props {
  assumptions: string[];
}

export default function AssumptionsPanel({
  assumptions
}: Props) {

  return (
    <details className="rounded-xl border border-border bg-surface p-5">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
        <Info size={16} className="text-accent" aria-hidden="true" />
        <span>Assumptions and Limitations ({assumptions.length})</span>
      </summary>

      <ul className="mt-4 space-y-2.5">
        {assumptions.map((assumption, index) => (
          <li key={index} className="flex gap-2.5 text-xs text-muted">
            <span className="font-semibold text-accent tabular-nums">
              {index + 1}.
            </span>
            <span>{assumption}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-lg bg-background p-3 text-xs text-muted">
        All projections use synthetic operational data. They are conditional estimates, not verified real-world outcomes.
      </div>
    </details>
  );
}