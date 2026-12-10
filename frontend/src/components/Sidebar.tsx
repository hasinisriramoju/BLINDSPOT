import { NavLink } from 'react-router-dom'

const navigation = [
  { name: 'Overview', path: '/' },
  { name: 'Anonymous Listening', path: '/listening' },
  { name: 'Invisible Demand', path: '/demand' },
  { name: 'Human Effort', path: '/human-effort' },
  { name: 'Intervention Simulator', path: '/simulator' },
  { name: 'Action Center', path: '/ticketing' },
  { name: 'Demand Recovery', path: '/recovery' },
]

export default function Sidebar() {
  return (
    <aside className="flex w-64 shrink-0 flex-col bg-primary text-white">
      <div className="border-b border-white/10 p-6">
        <h1 className="text-xl font-bold">BLINDSPOT</h1>
        <p className="text-xs text-white/60">
          Wellbeing Intelligence
        </p>
      </div>

      <nav className="flex-1 space-y-1 p-4">
        {navigation.map(({ name, path }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `block rounded-lg px-3 py-3 text-sm ${
                isActive
                  ? 'bg-accent text-white'
                  : 'text-white/70 hover:bg-white/10'
              }`
            }
          >
            {name}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-5 text-xs">
        ServiceNow Co-Innovation Day
        <p className="mt-1">Team 78</p>
      </div>
    </aside>
  )
}
