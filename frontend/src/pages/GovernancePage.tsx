import { Lock, Scale, ShieldCheck } from 'lucide-react'
import {
  Card,
  DataModeLabel,
  EvidenceStatus,
  PageHeader,
  SectionHeader,
  SyntheticDataBanner,
} from '@/components/ui'

export default function GovernancePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence & Data Governance"
        description="Safeguards, privacy boundaries, and evidence classification standards across BLINDSPOT."
        breadcrumbs={[{ label: 'Overview', to: '/' }, { label: 'Evidence & Governance' }]}
        badge={<DataModeLabel mode="synthetic" />}
      />

      <SyntheticDataBanner />

      <section>
        <SectionHeader
          title="Evidence Classification Standards"
          description="Every institutional finding must state its evidence source, status, and limitations."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="space-y-2">
            <EvidenceStatus status="observed" confidence="high" />
            <p className="text-xs text-muted">
              Directly supported by authorized university operational records
              (e.g., completed referrals, booked waits, scheduled slots).
            </p>
          </Card>
          <Card className="space-y-2">
            <EvidenceStatus status="estimated" confidence="moderate" />
            <p className="text-xs text-muted">
              Calculated using explicit, inspectable assumptions (e.g., potentially
              recoverable administrative hours or backlog projections).
            </p>
          </Card>
          <Card className="space-y-2">
            <EvidenceStatus status="possible" confidence="low" />
            <p className="text-xs text-muted">
              Friction pattern requiring investigation (e.g., abandoned bookings);
              never treated as clinical proof of student mental illness.
            </p>
          </Card>
          <Card className="space-y-2">
            <EvidenceStatus status="unknown" />
            <p className="text-xs text-muted">
              Insufficient information or completely silent demand; always rendered
              as <strong>Unknown</strong>, never zero.
            </p>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-foreground">
            <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Privacy & Non-Surveillance Rules</h3>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
            <li>No student names, IDs, emails, diagnoses, or clinical notes.</li>
            <li>Anonymous feedback cannot be linked to operational booking journeys.</li>
            <li>Public feedback routes do not expose leadership analytics.</li>
            <li>Platform functions with zero voluntary feedback submissions.</li>
          </ul>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-foreground">
            <Scale className="h-4 w-4 text-accent" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Accountable Decision Safeguards</h3>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
            <li>Never sum overlapping evidence sources as unique students.</li>
            <li>Simulate appointment capacity before recovering hidden demand.</li>
            <li>Mandatory human approval before creating institutional tasks.</li>
            <li>Distinguish task completion from verified recovery outcomes.</li>
          </ul>
        </Card>
      </section>

      <Card className="flex items-center gap-3 text-xs text-muted">
        <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>
          ServiceNow integration in this prototype uses a clearly labelled mock
          connector unless an authorized live instance is explicitly configured.
        </span>
      </Card>
    </div>
  )
}
