import { useCallback, useEffect, useState } from 'react'
import { api, fmtDateTime, inr, today } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import Receipt from '../components/Receipt'

const PM_PILL = { cash: 'pill-orange', upi: 'pill-green', mixed: 'pill-violet', card: 'pill-blue' }
const FILTERS = 'mb-4 flex flex-wrap items-center gap-2.5 [&_.field]:w-auto max-md:[&_.field]:min-w-0 max-md:[&_.field]:flex-[1_1_140px]'
const FILTER_LABEL = 'flex items-center gap-1.5 text-[0.88rem] text-muted'

export default function Bills() {
  const { can, zone } = useAuth()
  const showZone = !zone
  const [filters, setFilters] = useState({ from: today(), to: today(), q: '', status: '', payment_mode: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')

  const load = useCallback(() => {
    api('/invoices', { query: { ...filters, page } }).then(setData).catch((e) => setError(e.message))
  }, [filters, page])
  useEffect(() => { load() }, [load])

  const set = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }) }

  const view = async (id) => {
    setCancelling(false); setReason(''); setError('')
    try { setOpen(await api(`/invoices/${id}`)) } catch (e) { setError(e.message) }
  }

  const cancel = async () => {
    try {
      setOpen(await api(`/invoices/${open.id}/cancel`, { method: 'POST', body: { reason } }))
      setCancelling(false)
      load()
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="page">
      <div className="page-head"><div><div className="eyebrow">HISTORY</div><h1>Bills</h1></div></div>
      <div className={FILTERS}>
        <label className={FILTER_LABEL}>From <input type="date" className="field field-sm" value={filters.from} onChange={set('from')} /></label>
        <label className={FILTER_LABEL}>To <input type="date" className="field field-sm" value={filters.to} onChange={set('to')} /></label>
        <select className="field field-sm" value={filters.payment_mode} onChange={set('payment_mode')}>
          <option value="">All modes</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="mixed">Mixed</option>
        </select>
        <select className="field field-sm" value={filters.status} onChange={set('status')}>
          <option value="">All statuses</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option>
        </select>
        <input className="field field-sm min-w-[200px] flex-1" placeholder="Bill no., customer ID, name or phone" value={filters.q} onChange={set('q')} />
      </div>
      {error && !open && <div className="form-error">{error}</div>}

      <section className="panel">
        {!data ? <p className="text-muted">Loading…</p> : data.data.length === 0 ? <p className="text-muted">No bills for these filters.</p> : (
          <table className="table [&_tbody_tr]:cursor-pointer [&_tbody_tr:hover]:bg-white/3">
            <thead><tr><th>Bill no.</th>{showZone && <th>Zone</th>}<th>Date &amp; time</th><th>Customer</th><th>By</th><th>Items</th><th>Mode</th><th className="num">Total</th></tr></thead>
            <tbody>
              {data.data.map((b) => (
                <tr key={b.id} onClick={() => view(b.id)} className={b.status === 'cancelled' ? '[&_td]:opacity-50 [&_td.mono]:line-through' : ''}>
                  <td className="mono">{b.invoice_no}</td>{showZone && <td>{b.zone?.name}</td>}<td>{fmtDateTime(b.created_at)}</td>
                  <td>{b.customer_name || b.customer_phone || <span className="text-muted">—</span>}</td>
                  <td>{b.user?.name}</td><td>{b.items_count}</td>
                  <td>{b.status === 'cancelled' ? <span className="pill pill-red">cancelled</span> : <span className={`pill ${PM_PILL[b.payment_mode] || ''}`}>{b.payment_mode}</span>}</td>
                  <td className="num">{inr(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.last_page > 1 && (
          <div className="mt-3.5 flex items-center justify-between">
            <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-muted">Page {data.current_page} of {data.last_page} · {data.total} bills</span>
            <button className="btn btn-sm" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </section>

      {open && (
        <Modal title={`Bill ${open.invoice_no}`} onClose={() => setOpen(null)}>
          <Receipt invoice={open} />
          {cancelling && (
            <div className="mt-4">
              <label htmlFor="reason" className="mb-1.5 block text-[0.88rem] font-semibold">Reason for cancelling</label>
              <input id="reason" className="field" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong item billed" />
            </div>
          )}
          {error && <div className="form-error">{error}</div>}
          <div className="mt-[18px] flex justify-end gap-2.5">
            {can('admin', 'manager') && open.status === 'paid' && (
              cancelling
                ? <button className="btn btn-danger" disabled={!reason.trim()} onClick={cancel}>Confirm cancel</button>
                : <button className="btn btn-ghost-danger" onClick={() => setCancelling(true)}>Cancel bill</button>
            )}
            <button className="btn btn-primary" onClick={() => window.print()}>Reprint</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
