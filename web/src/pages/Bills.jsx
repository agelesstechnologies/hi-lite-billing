import { useCallback, useEffect, useState } from 'react'
import { api, fmtDateTime, inr, today } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import Receipt from '../components/Receipt'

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
      <div className="filters">
        <label>From <input type="date" className="field sm" value={filters.from} onChange={set('from')} /></label>
        <label>To <input type="date" className="field sm" value={filters.to} onChange={set('to')} /></label>
        <select className="field sm" value={filters.payment_mode} onChange={set('payment_mode')}>
          <option value="">All modes</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="mixed">Mixed</option>
        </select>
        <select className="field sm" value={filters.status} onChange={set('status')}>
          <option value="">All statuses</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option>
        </select>
        <input className="field sm grow" placeholder="Bill no., customer ID, name or phone" value={filters.q} onChange={set('q')} />
      </div>
      {error && !open && <div className="form-error">{error}</div>}

      <section className="panel">
        {!data ? <p className="muted">Loading…</p> : data.data.length === 0 ? <p className="muted">No bills for these filters.</p> : (
          <table className="table clickable">
            <thead><tr><th>Bill no.</th>{showZone && <th>Zone</th>}<th>Date &amp; time</th><th>Customer</th><th>By</th><th>Items</th><th>Mode</th><th className="num">Total</th></tr></thead>
            <tbody>
              {data.data.map((b) => (
                <tr key={b.id} onClick={() => view(b.id)} className={b.status === 'cancelled' ? 'void' : ''}>
                  <td className="mono">{b.invoice_no}</td>{showZone && <td>{b.zone?.name}</td>}<td>{fmtDateTime(b.created_at)}</td>
                  <td>{b.customer_name || b.customer_phone || <span className="muted">—</span>}</td>
                  <td>{b.user?.name}</td><td>{b.items_count}</td>
                  <td>{b.status === 'cancelled' ? <span className="pill pill-void">cancelled</span> : <span className={`pill pm-${b.payment_mode}`}>{b.payment_mode}</span>}</td>
                  <td className="num">{inr(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.last_page > 1 && (
          <div className="pager">
            <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="muted">Page {data.current_page} of {data.last_page} · {data.total} bills</span>
            <button className="btn sm" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </section>

      {open && (
        <Modal title={`Bill ${open.invoice_no}`} onClose={() => setOpen(null)}>
          <Receipt invoice={open} />
          {cancelling && (
            <div className="cancel-box">
              <label htmlFor="reason">Reason for cancelling</label>
              <input id="reason" className="field" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong item billed" />
            </div>
          )}
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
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
