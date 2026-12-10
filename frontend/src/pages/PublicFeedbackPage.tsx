import { Link } from 'react-router-dom'
import { MessageSquareHeart, ShieldAlert } from 'lucide-react'
import { Badge, Card, SyntheticDataBanner } from '@/components/ui'

export default function PublicFeedbackPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              BLINDSPOT · Public Student Channel
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-foreground">
              Anonymous Support Feedback
            </h1>
          </div>
          <Badge>No login required</Badge>
        </header>

        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-foreground"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Emergency notice:</strong> This feedback channel is not monitored
            for urgent clinical crises and does not book a counselling appointment.
            If you need immediate help, please contact university emergency or
            campus health services directly.
          </p>
        </div>

        <Card className="space-y-4 text-center py-10">
          <MessageSquareHeart className="mx-auto h-8 w-8 text-accent" aria-hidden="true" />
          <Badge variant="neutral">Integration placeholder · Module 02 (Member 2)</Badge>
          <h2 className="text-lg font-semibold text-foreground">
            Anonymous Listening Form Ready for Integration
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted">
            This public route is intentionally isolated from the authenticated
            leadership dashboard shell. Member 2 (<code>feature/demand</code>) owns
            the anonymous submission form and <code>POST /api/feedback</code> integration.
          </p>
        </Card>

        <SyntheticDataBanner />

        <div className="flex justify-center">
          <Link to="/login" className="text-xs font-medium text-accent hover:underline">
            Leadership Team Sign-In →
          </Link>
        </div>
      </div>
    </div>
  )
}
