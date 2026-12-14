import { ShieldCheck } from 'lucide-react'
import { ActionLink } from '../../components/ui/ActionLink'
import { Card } from '../../components/ui/Card'
import { DataModeLabel } from '../../components/ui/DataModeLabel'
import { PageHeader } from '../../components/ui/PageHeader'
import { useDecisionContext } from '../../hooks/useDecisionContext'
import FeedbackForm from './FeedbackForm'

export default function ListeningPage() {
  const { buildContextLink } = useDecisionContext()
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Anonymous Listening"
        description="Collect optional, non-identifying student feedback on barriers to support."
        badge={<DataModeLabel mode="synthetic" />}
        actions={
          <ActionLink to={buildContextLink('/demand')} variant="button">
            Understand hidden demand
          </ActionLink>
        }
      />
      <Card className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
        <span className="inline-flex items-center gap-2 text-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <strong>Privacy boundary:</strong> Responses exclude personal identifiers and groups under 10 remain suppressed.
          </span>
        </span>
        <span className="text-muted">Public submission link: /feedback</span>
      </Card>
      <FeedbackForm />
    </div>
  )
}
