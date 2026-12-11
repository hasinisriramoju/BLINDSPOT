import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import api from '../../services/api'
import type { Department } from '../../types'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'

// These values must match the categories the backend accepts
const CATEGORIES = [
  { value: 'access_barrier', label: 'Difficulty getting an appointment' },
  { value: 'schedule', label: "Appointment times didn't suit me" },
  { value: 'privacy', label: 'A privacy or confidentiality concern' },
]

const MAX_LENGTH = 500

// Simple guard against accidentally typing contact details
function looksPersonal(text: string) {
  const email = /\S+@\S+\.\S+/
  const phone = /\d[\d\s-]{8,}\d/
  return email.test(text) || phone.test(text)
}

export default function ListeningPage() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [departmentId, setDepartmentId] = useState('D001')
  const [category, setCategory] = useState('access_barrier')
  const [message, setMessage] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    api
      .get<Department[]>('/departments')
      .then((res) => setDepartments(res.data))
      .catch(() => setDepartments([]))
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (looksPersonal(message)) {
      setError(
        'Your message looks like it contains an email address or phone number. Please remove it so your feedback stays anonymous.'
      )
      return
    }

    setSubmitting(true)
    try {
      await api.post('/feedback', {
        department_id: departmentId,
        category,
        message: message.trim(),
      })
      setDone(true)
    } catch {
      setError('Sorry, your feedback could not be sent. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    setMessage('')
    setConsent(false)
    setError(null)
    setDone(false)
  }

  if (done) {
    return (
      <div>
        <PageHeader
          title="Anonymous Listening"
          description="Understand student needs and barriers."
        />
        <Card className="max-w-2xl space-y-4">
          <Badge variant="success">Feedback received</Badge>
          <h2 className="text-lg font-semibold">
            Thank you for your feedback.
          </h2>
          <p className="text-sm text-muted">
            It was saved anonymously. This is a prototype, so no real
            university received it. If you need support, please contact your
            university's official support services.
          </p>
          <Button variant="secondary" onClick={reset}>
            Submit another response
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Anonymous Listening"
        description="An optional, anonymous way to tell the university about barriers to support."
      />

      <Card className="max-w-2xl">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge variant="neutral">Synthetic demo data</Badge>
          <Badge variant="warning">Optional and anonymous</Badge>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="dept" className="mb-1 block text-sm font-medium">
              Which service is this about?
            </label>
            <select
              id="dept"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
            >
              {departments.length === 0 ? (
                <option value="D001">Counselling Services</option>
              ) : (
                departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <fieldset>
            <legend className="mb-1 text-sm font-medium">
              What kind of difficulty did you experience?
            </legend>
            <div className="space-y-2">
              {CATEGORIES.map((c) => (
                <label key={c.value} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="category"
                    value={c.value}
                    checked={category === c.value}
                    onChange={() => setCategory(c.value)}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="msg" className="mb-1 block text-sm font-medium">
              Tell us a little more
            </label>
            <textarea
              id="msg"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_LENGTH))}
              rows={4}
              required
              placeholder="Please do not include your name, student ID, email or phone number."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
            />
            <p className="mt-1 text-xs text-muted">
              {message.length}/{MAX_LENGTH} characters
            </p>
          </div>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1"
            />
            <span>
              I understand this form is voluntary and anonymous, and I have
              not included any personal details.
            </span>
          </label>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting || !consent || message.trim().length === 0}
          >
            {submitting ? 'Sending…' : 'Submit feedback'}
          </Button>
        </form>

        <p className="mt-5 border-t border-border pt-4 text-xs text-muted">
          This form is not monitored for emergencies and does not create a
          counselling appointment. If you need help now, contact your
          university's official support services or local emergency services.
        </p>
      </Card>
    </div>
  )
}