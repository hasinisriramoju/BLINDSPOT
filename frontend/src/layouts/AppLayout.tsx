import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Building2, LogOut, Menu, User } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import { Badge } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'

const ROUTE_LABELS: Record<string, string> = {
  '/': "Today's Overview · Command Center",
  '/dashboard': "Today's Overview · Command Center",
  '/listening': 'Student Feedback · Anonymous Listening',
  '/demand': 'Overlooked Demand · Invisible Demand',
  '/intelligence/demand': 'Overlooked Demand · Invisible Demand',
  '/human-effort': 'Department Workload · Human Effort',
  '/intelligence/barriers': 'Department Workload · Human Effort',
  '/simulator': 'Compare Solutions · Intervention Simulator',
  '/interventions/simulator': 'Compare Solutions · Intervention Simulator',
  '/ticketing': 'Institutional Actions · Reverse Ticketing',
  '/actions': 'Institutional Actions · Reverse Ticketing',
  '/recovery': 'Access Recovery · Demand Recovery',
  '/impact': 'Access Recovery · Demand Recovery',
  '/governance': 'Evidence & Data Governance',
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement | null>(null)
  const { user, authRequired, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!profileOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false)
    }
    const onPointerDown = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [profileOpen])

  const currentLabel = ROUTE_LABELS[location.pathname] || 'Leadership Workspace'

  async function handleSignOut() {
    setProfileOpen(false)
    await signOut()
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:text-white"
      >
        Skip to main content
      </a>

      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-border p-2 text-foreground hover:bg-background lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-muted">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate font-medium">Demo University</span>
                <span aria-hidden="true">·</span>
                <span className="hidden truncate sm:inline">{currentLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Badge>Demo data</Badge>

            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-slate-100"
              >
                <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {user?.name || 'Director of Wellbeing'}
                </span>
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-border bg-surface p-2 shadow-lg"
                >
                  <div className="border-b border-border px-2.5 py-2 text-xs">
                    <p className="font-semibold text-foreground">
                      {user?.name || 'Director of Student Wellbeing'}
                    </p>
                    <p className="text-muted">
                      {authRequired
                        ? 'Authenticated session'
                        : 'Demo mode (auth optional)'}
                    </p>
                  </div>

                  <div className="mt-1 space-y-1">
                    <Link
                      to="/feedback"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-background"
                    >
                      Public feedback route
                    </Link>
                    <Link
                      to="/login?switch=1"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-background"
                    >
                      Switch leadership session
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-danger hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
