import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, getZone, setToken, setZoneStore } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!getToken())
  const [zones, setZones] = useState([])
  const [zone, setZoneState] = useState(getZone())

  // Admin / manager choose the zone they work in; '' = all zones (view only for counter work).
  const setZone = useCallback((z) => { setZoneStore(z); setZoneState(z ? String(z) : '') }, [])

  useEffect(() => {
    if (user) api('/zones').then(setZones).catch(() => {})
  }, [user])

  useEffect(() => {
    if (getToken()) {
      api('/me').then(setUser).catch(() => setToken(null)).finally(() => setReady(true))
    }
    const onLogout = () => setUser(null)
    window.addEventListener('hilite:logout', onLogout)
    return () => window.removeEventListener('hilite:logout', onLogout)
  }, [])

  const login = useCallback(async (login, password) => {
    const res = await api('/login', { method: 'POST', body: { login, password } })
    setToken(res.token)
    setUser(res.user)
  }, [])

  const logout = useCallback(async () => {
    try { await api('/logout', { method: 'POST' }) } catch { /* token may already be gone */ }
    setToken(null)
    setUser(null)
  }, [])

  const can = useCallback((...roles) => !!user && roles.includes(user.role), [user])

  // The zone this session works in: a cashier's own zone, or the admin/manager's pick ('' = all).
  const workZone = user?.role === 'cashier' ? String(user.zone_id || '') : zone
  const zoneName = (id) => zones.find((z) => String(z.id) === String(id))?.name || ''

  return <AuthContext.Provider value={{ user, ready, login, logout, can, zones, setZones, zone: workZone, setZone, zoneName }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
