import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Button, Card, DataModeLabel } from '@/components/ui'

export default function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, authRequired, signIn, signInDemo, allowDemoLogin, error } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const switchingSession = searchParams.get('switch') === '1'
  if (user && authRequired && !switchingSession) {
    return <Navigate to="/" replace />
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setValidationError('Enter a valid university email address.')
      return
    }
    if (!password) {
      setValidationError('Enter your leadership account password.')
      return
    }
    setValidationError(null)
    setSubmitting(true)
    const ok = await signIn(trimmedEmail, password)
    setSubmitting(false)
    if (ok) navigate('/', { replace: true })
  }

  async function handleDemoLogin() {
    setValidationError(null)
    setSubmitting(true)
    const ok = await signInDemo()
    setSubmitting(false)
    if (ok) navigate('/', { replace: true })
  }

  const activeError = validationError || error

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white">
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" className="opacity-45" />
              <circle cx="12" cy="12" r="5" />
              <circle cx="12" cy="12" r="1.5" fill="currentColor" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            BLINDSPOT
          </h1>
          <p className="mt-1 text-sm text-muted">
            Institutional Wellbeing Intelligence · Leadership Portal
          </p>
        </div>

        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted">
              Authorized University Access
            </span>
            <DataModeLabel mode="synthetic" />
          </div>

          <p className="rounded-lg border border-border bg-background/60 px-3 py-2 text-xs text-muted">
            Restricted to authorized Student Wellbeing leadership. Self-registration
            is disabled; access is provisioned by university administration.
          </p>

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div>
              <label
                htmlFor="leadership-email"
                className="mb-1 block text-xs font-medium text-foreground"
              >
                University email
              </label>
              <input
                id="leadership-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="director@demo-university.edu"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="leadership-password"
                className="mb-1 block text-xs font-medium text-foreground"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="leadership-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background py-2 pl-3 pr-10 text-sm text-foreground"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {activeError && (
              <p role="alert" className="text-xs font-medium text-danger">
                {activeError}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Signing in...' : 'Sign in to Command Center'}
            </Button>
          </form>

          {allowDemoLogin && (
            <div className="border-t border-border pt-3">
              <Button
                variant="secondary"
                disabled={submitting}
                onClick={handleDemoLogin}
                className="w-full"
              >
                Sign in with Authorized Demo Account
              </Button>
            </div>
          )}
        </Card>

        <div className="flex flex-col items-center gap-2 text-center text-xs text-muted">
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Students submitting optional anonymous feedback do not need to sign in.
          </p>
          <Link to="/feedback" className="font-medium text-accent hover:underline">
            Open Public Anonymous Feedback Route →
          </Link>
        </div>
      </div>
    </div>
  )
}
