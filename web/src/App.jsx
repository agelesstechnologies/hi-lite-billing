import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Pos from './pages/Pos'
import Bills from './pages/Bills'
import Items from './pages/Items'
import Reports from './pages/Reports'
import Users from './pages/Users'
import Settings from './pages/Settings'
import Customers from './pages/Customers'

function Protected({ roles, children }) {
  const { user, ready, can } = useAuth()
  if (!ready) return <div className="grid h-full place-items-center text-muted">Loading…</div>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !can(...roles)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="pos" element={<Protected roles={['admin', 'manager', 'cashier']}><Pos /></Protected>} />
        <Route path="bills" element={<Bills />} />
        <Route path="customers" element={<Customers />} />
        <Route path="items" element={<Protected roles={['admin', 'manager']}><Items /></Protected>} />
        <Route path="reports" element={<Protected roles={['admin', 'manager']}><Reports /></Protected>} />
        <Route path="users" element={<Protected roles={['admin']}><Users /></Protected>} />
        <Route path="settings" element={<Protected roles={['admin']}><Settings /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
