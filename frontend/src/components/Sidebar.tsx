import { useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  EyeOff,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sliders,
  UserCheck,
  X,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useDecisionContext } from '@/hooks/useDecisionContext'
import { cn } from '@/lib/utils'

interface NavItem {
  name: string
  path: string
  aliases?: string[]
  icon: typeof Compass
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        name: 'Command Center',
        path: '/',
        aliases: ['/dashboard'],
        icon: Compass,
      },
    ],
  },
  {
    label: 'Understand',
    items: [
      {
        name: 'Anonymous Listening',
        path: '/listening',
        icon: MessageSquare,
      },
      {
        name: 'Hidden Student Needs',
        path: '/demand',
        aliases: ['/intelligence/demand'],
        icon: EyeOff,
      },
      {
        name: 'Staff Workload',
        path: '/human-effort',
        aliases: ['/intelligence/barriers'],
        icon: Activity,
      },
    ],
  },
  {
    label: 'Take Action',
    items: [
      {
        name: 'Test a Solution',
        path: '/simulator',
        aliases: ['/interventions/simulator'],
        icon: Sliders,
      },
      {
        name: 'Assign an Action',
        path: '/ticketing',
        aliases: ['/actions'],
        icon: CheckSquare,
      },
      {
        name: 'Track Results',
        path: '/recovery',
        aliases: ['/impact'],
        icon: BarChart3,
      },
    ],
  },
]

interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, signOut } = useAuth()
  const { buildContextLink } = useDecisionContext()
  const navigate = useNavigate()
  const location = useLocation()

  const resolveNavTarget = (path: string) =>
    path === '/' ? '/' : buildContextLink(path)

  const isRouteActive = (item: NavItem) => {
    if (item.path === '/') {
      return location.pathname === '/' || location.pathname === '/dashboard'
    }
    return (
      location.pathname === item.path ||
      Boolean(item.aliases?.includes(location.pathname))
    )
  }

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, onCloseMobile])

  async function handleLogout() {
    await signOut()
    onCloseMobile()
    navigate('/login')
  }

  const sidebarContent = (isMobile: boolean) => {
    const isCompact = collapsed && !isMobile

    return (
      <div className="flex h-full flex-col bg-primary text-white">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          {!isCompact && (
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate text-lg font-bold tracking-tight">
                  BLINDSPOT
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-white/60">
                See beyond the visible
              </p>
            </div>
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-5 overflow-y-auto px-3 py-5"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCompact && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isRouteActive(item)
                  return (
                    <NavLink
                      key={item.path}
                      to={resolveNavTarget(item.path)}
                      end={item.path === '/'}
                      onClick={isMobile ? onCloseMobile : undefined}
                      title={isCompact ? item.name : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                        isCompact && 'justify-center px-2',
                        active
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!isCompact && <span className="truncate">{item.name}</span>}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3">
          <NavLink
            to="/governance"
            onClick={isMobile ? onCloseMobile : undefined}
            title={isCompact ? 'Data governance' : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors motion-reduce:transition-none',
                isCompact && 'justify-center px-2',
                isActive
                  ? 'bg-accent text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              )
            }
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Data governance</span>}
          </NavLink>

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-lg bg-white/5 px-3 py-2 text-xs',
              isCompact && 'justify-center px-2'
            )}
          >
            <UserCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">
                  {user?.name || 'Director of Wellbeing'}
                </p>
                <p className="truncate text-[11px] text-white/60">
                  {user?.auth_mode === 'authenticated'
                    ? 'Authorized leadership'
                    : 'Demo workspace'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={isCompact ? 'Sign out' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white',
              isCompact && 'justify-center px-2'
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Sign out</span>}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 motion-reduce:transition-none lg:block',
          collapsed ? 'w-20' : 'w-60'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-primary/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  )
}
