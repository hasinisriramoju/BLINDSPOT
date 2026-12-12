import { PageHeader } from '../../components/ui/PageHeader'
import FeedbackForm from './FeedbackForm'

export default function ListeningPage() {
  return (
    <div>
      <PageHeader
        title="Anonymous Listening"
        description="An optional, anonymous way to tell the university about barriers to support."
      />
      <FeedbackForm />
    </div>
  )
}