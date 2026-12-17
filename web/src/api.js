const TOKEN_KEY = 'hilite_token'
const ZONE_KEY = 'hilite_zone'

// Zone chosen by admin/manager in the sidebar ('' = all zones). Cashiers are locked to their zone by the server.
export const getZone = () => localStorage.getItem(ZONE_KEY) || ''
export const setZoneStore = (z) => (z ? localStorage.setItem(ZONE_KEY, String(z)) : localStorage.removeItem(ZONE_KEY))

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message)
    this.status = status
    this.errors = errors || {}
  }
}

export async function api(path, { method = 'GET', body, query } = {}) {
  let url = '/api' + path
  if (query) {
    const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null))
    if (qs.toString()) url += '?' + qs
  }
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (getZone()) headers['X-Zone-Id'] = getZone()

  let res
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError('Cannot reach the billing server. Check the connection and try again.', 0)
  }
  if (res.status === 401 && token) {
    setToken(null)
    window.dispatchEvent(new Event('hilite:logout'))
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const first = data.errors && Object.values(data.errors)[0]?.[0]
    throw new ApiError(first || data.message || 'Something went wrong.', res.status, data.errors)
  }
  return data
}

export const inr = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const fmtDateTime = (s) =>
  new Date(s).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export const normalizePhone = (s) => String(s || '').replace(/\D/g, '').slice(-10)
export const isMobile = (p) => /^[6-9]\d{9}$/.test(p)

/** Customer ID shown everywhere (mirrors Customer::codeFor on the server). */
export const custCode = (id) => (id ? 'HB-C' + String(id).padStart(5, '0') : '')
