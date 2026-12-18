import { useEffect, useState } from 'react'
import { api } from '../api'
import { resetReceiptSettings } from '../components/Receipt'
import { useAuth } from '../auth'

const FIELDS = [
  ['business_name', 'Name on receipt'],
  ['legal_name', 'Registered business name'],
  ['gstin', 'GSTIN (15 characters)'],
  ['phone', 'Phone'],
  ['upi_id', 'Shop UPI ID for dynamic QR (e.g. hilite@okaxis)'],
  ['upi_name', 'UPI payee name'],
  ['coins_per_rupee', 'Coins per ₹1 recharged'],
]

const LABEL = 'mb-3.5 block text-[0.88rem] font-semibold [&_.field]:mt-1.5'

export default function Settings() {
  const [s, setS] = useState(null)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { api('/settings').then(setS).catch((e) => setError(e.message)) }, [])

  const save = async (e) => {
    e.preventDefault(); setError(''); setMsg('')
    try {
      setS(await api('/settings', { method: 'PUT', body: s }))
      resetReceiptSettings()
      setMsg('Saved. New receipts will use these details.')
    } catch (err) { setError(err.message) }
  }

  if (!s) return <div className="page"><p className="text-muted">{error || 'Loading…'}</p></div>
  return (
    <div className="page">
      <div className="page-head"><div><div className="eyebrow">RECEIPT &amp; BUSINESS</div><h1>Settings</h1></div></div>
      <section className="panel max-w-[640px]">
        <form onSubmit={save}>
          {FIELDS.map(([k, label]) => (
            <label key={k} className={LABEL}>{label}<input className="field" value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></label>
          ))}
          <label className={LABEL}>Address<textarea className="field" rows={3} value={s.address || ''} onChange={(e) => setS({ ...s, address: e.target.value })} /></label>
          <label className={LABEL}>Receipt footer<textarea className="field" rows={2} value={s.receipt_footer || ''} onChange={(e) => setS({ ...s, receipt_footer: e.target.value })} /></label>
          {error && <div className="form-error">{error}</div>}
          {msg && <div className="form-ok">{msg}</div>}
          <div className="mt-[18px] flex justify-end gap-2.5"><button className="btn btn-primary">Save settings</button></div>
        </form>
      </section>
      <Zones />
    </div>
  )
}

function Zones() {
  const { zones, setZones } = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => { setRows(zones.map((z) => ({ ...z }))) }, [zones])

  const save = async (z) => {
    setError(''); setMsg('')
    try {
      const saved = await api(z.id ? `/zones/${z.id}` : '/zones', { method: z.id ? 'PUT' : 'POST', body: { name: z.name, bill_prefix: z.bill_prefix, is_active: z.is_active } })
      setZones(await api('/zones'))
      setMsg(`${saved.name} saved.`)
    } catch (e) { setError(e.message) }
  }
  const upd = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))

  if (!rows) return null
  return (
    <section className="panel max-w-[640px]">
      <div className="flex items-baseline justify-between"><h2>Zones</h2>
        <button className="btn btn-sm" onClick={() => setRows([...rows, { name: `Zone ${rows.length + 1}`, bill_prefix: `HB${rows.length + 1}`, is_active: true }])}>+ Zone</button>
      </div>
      <p className="-mt-1.5 text-[0.82rem] text-muted">Each zone has its own items, bills and reports. Bill numbers run per zone: PREFIX/26-27/00001. Customers and coins are shared.</p>
      <table className="table">
        <thead><tr><th>Name</th><th>Bill prefix</th><th>On</th><th /></tr></thead>
        <tbody>
          {rows.map((z, i) => (
            <tr key={z.id || `new${i}`}>
              <td><input className="field field-sm" value={z.name} onChange={(e) => upd(i, 'name', e.target.value)} /></td>
              <td><input className="field field-sm w-[110px]" value={z.bill_prefix} onChange={(e) => upd(i, 'bill_prefix', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} /></td>
              <td><input type="checkbox" checked={z.is_active} onChange={(e) => upd(i, 'is_active', e.target.checked)} aria-label="Zone on" /></td>
              <td className="num"><button className="btn btn-sm btn-primary" onClick={() => save(z)}>{z.id ? 'Save' : 'Add'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && <div className="form-error">{error}</div>}
      {msg && <div className="form-ok">{msg}</div>}
    </section>
  )
}
