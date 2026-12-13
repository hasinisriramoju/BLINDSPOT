import { ActionLink } from '../../components/ui/ActionLink'
import { PageHeader } from '../../components/ui/PageHeader'
import { useDecisionContext } from '../../hooks/useDecisionContext'
import FeedbackForm from './FeedbackForm'

export default function ListeningPage() {
  const { buildContextLink } = useDecisionContext()
  return (
    <div className="space-y-4">
      <PageHeader
        title="Anonymous Listening"
        description="An optional, anonymous way to tell the university about barriers to support."
        actions={
          <ActionLink to={buildContextLink('/demand')} variant="button">
            Continue to Hidden Student Needs
          </ActionLink>
        }
      />
      <FeedbackForm />
    </div>
  )
}
