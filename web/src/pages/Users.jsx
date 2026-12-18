import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import PhoneInput, { cleanPhone, phoneProblem } from '../components/PhoneInput'

const ROLE_PILL = { manager: 'pill-orange', admin: 'pill-blue' }
const LABEL = 'mb-3.5 block text-[0.88rem] font-semibold [&_.field]:mt-1.5'
const ROW_2 = 'grid grid-cols-2 gap-3 max-xs:grid-cols-1'

const EMPTY = { name: '', email: '', phone: '', role: 'cashier', zone_id: '', is_active: true, password: '' }

export default function Users() {
  const { zones } = useAuth()
  const [users, setUsers] = useState([])
  const [edit, setEdit] = useState(null)
  const [error, setError] = useState('')

  const load = () => api('/users').then(setUsers).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault(); setError('')
    if (edit.phone && phoneProblem(edit.phone)) return setError(`Phone number: ${phoneProblem(edit.phone)}.`)
    if (!edit.phone && !edit.email) return setError('Enter a phone number or an email.')
    if (edit.role === 'cashier' && !edit.zone_id) return setError('Choose the zone this cashier works in.')
    const body = { ...edit, email: edit.email || null, phone: edit.phone || null, zone_id: edit.role === 'cashier' ? Number(edit.zone_id) : null }
    try {
      await api(edit.id ? `/users/${edit.id}` : '/users', { method: edit.id ? 'PUT' : 'POST', body })
      setEdit(null); load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><div className="eyebrow">STAFF ACCESS</div><h1>Users</h1></div>
        <button className="btn btn-primary" onClick={() => { setError(''); setEdit(EMPTY) }}>+ User</button>
      </div>
      <section className="panel">
        <table className="table [&_tbody_tr]:cursor-pointer [&_tbody_tr:hover]:bg-white/3">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Role</th><th>Zone</th><th>Status</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} onClick={() => { setError(''); setEdit({ ...u, email: u.email || '', phone: cleanPhone(u.phone), zone_id: u.zone_id || '', password: '' }) }} className={u.is_active ? '' : '[&_td]:opacity-50 [&_td.mono]:line-through'}>
                <td>{u.name}</td><td>{u.phone}</td><td>{u.email}</td>
                <td><span className={`pill ${ROLE_PILL[u.role] || ''}`}>{u.role}</span></td>
                <td>{u.role === 'cashier' ? u.zone?.name || <span className="pill pill-red">no zone</span> : <span className="text-muted">All zones</span>}</td>
                <td>{u.is_active ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[0.82rem] text-muted">Admins manage everything. Managers add and edit rides, view all bills, cancel bills and see reports. Neither admins nor managers bill: billing is done by the zone cashiers (Ride1, Ride2). Cashiers work in one zone: they bill that zone's items and see only their own bills. Customers are shared by all zones.</p>
      </section>

      {edit && (
        <Modal title={edit.id ? 'Edit user' : 'New user'} onClose={() => setEdit(null)}>
          <form onSubmit={save}>
            <label className={LABEL}>Name<input className="field" required autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <div className={ROW_2}>
              <label className={LABEL}>Phone (10 digits)<PhoneInput value={edit.phone} onChange={(v) => setEdit({ ...edit, phone: v })} placeholder="9876543210" /></label>
              <label className={LABEL}>Email<input className="field" type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></label>
            </div>
            <div className={ROW_2}>
              <label className={LABEL}>Role
                <select className="field" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                  <option value="cashier">Cashier</option><option value="manager">Manager</option><option value="admin">Admin</option>
                </select>
              </label>
              {edit.role === 'cashier' ? (
                <label className={LABEL}>Zone *
                  <select className="field" value={edit.zone_id || ''} onChange={(e) => setEdit({ ...edit, zone_id: e.target.value })}>
                    <option value="">Choose zone</option>
                    {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                  </select>
                </label>
              ) : <label className={LABEL}>Zone<input className="field" value="All zones" readOnly /></label>}
            </div>
            <div className={ROW_2}>
              <label className={LABEL}>{edit.id ? 'New password (leave blank to keep)' : 'Password'}
                <input className="field" type="password" autoComplete="new-password" required={!edit.id} minLength={6} value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
              </label>
            </div>
            <label className="mb-3.5 flex items-center gap-2 text-[0.88rem] font-medium"><input type="checkbox" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> Account active (can sign in)</label>
            {error && <div className="form-error">{error}</div>}
            <div className="mt-[18px] flex justify-end gap-2.5"><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary">Save user</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
