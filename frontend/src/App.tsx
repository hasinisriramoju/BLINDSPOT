import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import AppLayout from './layouts/AppLayout'

import DashboardPage from './modules/dashboard/DashboardPage'
import ListeningPage from './modules/listening/ListeningPage'
import DemandPage from './modules/demand/DemandPage'
import HumanEffortPage from './modules/human-effort/HumanEffortPage'
import SimulatorPage from './modules/simulator/SimulatorPage'
import TicketingPage from './modules/ticketing/TicketingPage'
import RecoveryPage from './modules/recovery/RecoveryPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="listening" element={<ListeningPage />} />
          <Route path="demand" element={<DemandPage />} />
          <Route path="human-effort" element={<HumanEffortPage />} />
          <Route path="simulator" element={<SimulatorPage />} />
          <Route path="ticketing" element={<TicketingPage />} />
          <Route path="recovery" element={<RecoveryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
