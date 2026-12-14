import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { DecisionProvider } from '@/context/DecisionContext'
import { useAuth } from '@/hooks/useAuth'
import AppLayout from '@/layouts/AppLayout'
import { LoadingSkeleton } from '@/components/ui'

const DashboardPage = lazy(() => import('@/modules/dashboard/DashboardPage'))
const ListeningPage = lazy(() => import('@/modules/listening/ListeningPage'))
const DemandPage = lazy(() => import('@/modules/demand/DemandPage'))
const HumanEffortPage = lazy(
  () => import('@/modules/human-effort/HumanEffortPage')
)
const SimulatorPage = lazy(() => import('@/modules/simulator/SimulatorPage'))
const TicketingPage = lazy(() => import('@/modules/ticketing/TicketingPage'))
const RecoveryPage = lazy(() => import('@/modules/recovery/RecoveryPage'))

const LoginPage = lazy(() => import('@/pages/LoginPage'))
const PublicFeedbackPage = lazy(() => import('@/pages/PublicFeedbackPage'))
const GovernancePage = lazy(() => import('@/pages/GovernancePage'))

function PageFallback() {
  return (
    <div className="mx-auto max-w-5xl p-6">
      <LoadingSkeleton rows={5} />
    </div>
  )
}

function LeadershipGuard({ children }: { children: ReactNode }) {
  const { authRequired, user, isLoading } = useAuth()

  if (isLoading) {
    return <PageFallback />
  }

  if (authRequired && !user) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <DecisionProvider>
        <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {/* Public & Authentication Routes (outside leadership shell) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/feedback" element={<PublicFeedbackPage />} />

            {/* Leadership Routes (protected when AUTH_REQUIRED=true) */}
            <Route
              element={
                <LeadershipGuard>
                  <AppLayout />
                </LeadershipGuard>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="listening" element={<ListeningPage />} />
              <Route path="demand" element={<DemandPage />} />
              <Route path="intelligence/demand" element={<DemandPage />} />
              <Route path="human-effort" element={<HumanEffortPage />} />
              <Route path="intelligence/barriers" element={<HumanEffortPage />} />
              <Route path="simulator" element={<SimulatorPage />} />
              <Route path="interventions/simulator" element={<SimulatorPage />} />
              <Route path="ticketing" element={<TicketingPage />} />
              <Route path="actions" element={<TicketingPage />} />
              <Route path="recovery" element={<RecoveryPage />} />
              <Route path="impact" element={<RecoveryPage />} />
              <Route path="governance" element={<GovernancePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
        </BrowserRouter>
      </DecisionProvider>
    </AuthProvider>
  )
}
