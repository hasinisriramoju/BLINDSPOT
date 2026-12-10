import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { Badge } from '../components/ui'

export default function AppLayout() {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />

      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-6">
          <span className="text-sm font-medium">
            Leadership Workspace
          </span>
          <Badge>Demo data</Badge>
        </header>

        <main className="p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
