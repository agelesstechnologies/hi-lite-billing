import { useCallback, useEffect, useState } from 'react'
import { api, fmtDateTime, inr, isMobile, today } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import CoinSlip from '../components/CoinSlip'
import PhoneInput, { cleanPhone, phoneProblem } from '../components/PhoneInput'

const EMPTY = { name: '', phone: '', address: '', email: '', dob: '' }
const TYPE_LABEL = { recharge: 'Recharge', bonus: 'Bonus', redeem: 'Rides', adjust: 'Adjustment' }

export default function Customers() {
  const { can, zone } = useAuth()
  const counter = can('admin', 'cashier') // can register, recharge, redeem
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api('/customers', { query: { q, page } }).then(setList).catch((e) => setError(e.message))
  }, [q, page])
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t) }, [load])

  const onSaved = (customer) => {
    setForm(null)
    load()
    setOpenId(customer.id)
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><div className="eyebrow">DETAILS &amp; COINS</div><h1>Customers</h1></div>
        {counter && <button className="btn btn-primary" onClick={() => setForm({ ...EMPTY, phone: /^\d+$/.test(q.replace(/\s/g, '')) ? q : '' })}>+ New customer</button>}
      </div>

      <div className="filters">
        <input className="field grow" autoFocus placeholder="Search by customer ID (HB-C00001), phone or name" value={q}
          onChange={(e) => { setPage(1); setQ(e.target.value) }} />
      </div>
      {error && <div className="form-error">{error}</div>}

      <section className="panel">
        {!list ? <p className="muted">Loading…</p> : list.data.length === 0 ? (
          <div className="empty">
            <p className="muted">{q ? 'No customer found.' : 'No customers registered yet.'}</p>
            {counter && q && <button className="btn btn-primary" onClick={() => setForm({ ...EMPTY, phone: /^[\d\s+-]+$/.test(q) ? q : '', name: /^[\d\s+-]+$/.test(q) ? '' : q })}>Register this customer</button>}
          </div>
        ) : (
          <table className="table clickable">
            <thead><tr><th>Customer ID</th><th>Name</th><th>Phone</th><th>Address</th><th className="num">Coins</th><th>Registered</th></tr></thead>
            <tbody>
              {list.data.map((c) => (
                <tr key={c.id} onClick={() => setOpenId(c.id)}>
                  <td className="mono cust-id-cell">{c.code}</td><td>{c.name}</td><td className="mono">{c.phone}</td>
                  <td className="clip">{c.address || <span className="pill pill-void">address missing</span>}</td>
                  <td className="num"><span className="coins">{c.coin_balance}</span></td>
                  <td>{fmtDateTime(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {list && list.last_page > 1 && (
          <div className="pager">
            <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="muted">Page {list.current_page} of {list.last_page} · {list.total} customers</span>
            <button className="btn sm" disabled={page >= list.last_page} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </section>

      {form && <CustomerForm initial={form} onClose={() => setForm(null)} onSaved={onSaved} />}
      {openId && <CustomerCard id={openId} counter={counter} zone={zone} isAdmin={can('admin')} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  )
}

export function CustomerForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState({ ...initial, phone: cleanPhone(initial.phone) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [welcome, setWelcome] = useState(null)
  const set = (k) => (e) => { setError(''); setF({ ...f, [k]: e.target.value }) }

  const save = async (e) => {
    e.preventDefault()
    const phone = f.phone
    if (!phone) return setError('Enter the phone number.')
    if (!isMobile(phone)) return setError(`Phone number: ${phoneProblem(phone) || 'enter a valid 10-digit mobile number'}.`)
    if (!f.name.trim()) return setError('Enter the customer name.')
    if (!f.address.trim()) return setError('Enter the customer address.')
    setBusy(true)
    try {
      const body = { ...f, phone, email: f.email || null, dob: f.dob || null }
      if (f.id) {
        onSaved(await api(`/customers/${f.id}`, { method: 'PUT', body }))
      } else {
        const res = await api('/customers', { method: 'POST', body })
        if (res.welcome) setWelcome(res)
        else onSaved(res.customer)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (welcome) {
    return (
      <Modal title="Customer registered" onClose={() => onSaved(welcome.customer)}>
        <CoinSlip customer={welcome.customer} txns={[welcome.welcome]} />
        <div className="modal-actions">
          <button className="btn" onClick={() => window.print()}>Print slip</button>
          <button className="btn btn-primary" autoFocus onClick={() => onSaved(welcome.customer)}>Open customer</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={f.id ? 'Edit customer' : 'New customer'} onClose={onClose}>
      <form onSubmit={save} className="form" noValidate>
        <div className="row-2">
          <label>Phone number *<PhoneInput autoFocus={!f.phone} value={f.phone} onChange={(v) => { setError(''); setF({ ...f, phone: v }) }} placeholder="9876543210" /></label>
          <label>Name *<input className="field" autoFocus={!!f.phone} value={f.name} onChange={set('name')} /></label>
        </div>
        <label>Address *<textarea className="field" rows={2} value={f.address || ''} onChange={set('address')} placeholder="House, street, place" /></label>
        <div className="row-2">
          <label>Email<input className="field" type="email" value={f.email || ''} onChange={set('email')} /></label>
          <label>Date of birth<input className="field" type="date" max={today()} value={f.dob || ''} onChange={set('dob')} /></label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : f.id ? 'Save' : 'Register customer'}</button>
        </div>
      </form>
    </Modal>
  )
}

function CustomerCard({ id, counter, zone, isAdmin, onClose, onChanged }) {
  const [data, setData] = useState(null)
  const [mode, setMode] = useState(null) // recharge | redeem | adjust | edit
  const [slip, setSlip] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => api(`/customers/${id}`).then(setData).catch((e) => setError(e.message)), [id])
  useEffect(() => { load() }, [load])

  const done = (customer, txns) => {
    setMode(null)
    setSlip({ customer, txns })
    load()
    onChanged()
  }

  if (slip) {
    return (
      <Modal title="Done" onClose={() => setSlip(null)}>
        <CoinSlip customer={slip.customer} txns={slip.txns} />
        <div className="modal-actions">
          <button className="btn" onClick={() => window.print()}>Print slip</button>
          <button className="btn btn-primary" autoFocus onClick={() => setSlip(null)}>Back to customer</button>
        </div>
      </Modal>
    )
  }
  if (mode === 'edit') {
    return <CustomerForm initial={{ ...data.customer, dob: data.customer.dob || '', email: data.customer.email || '' }} onClose={() => setMode(null)} onSaved={() => { setMode(null); load(); onChanged() }} />
  }
  if (mode === 'recharge') return <Recharge customer={data.customer} onClose={() => setMode(null)} onDone={done} />
  if (mode === 'redeem') return <Redeem customer={data.customer} onClose={() => setMode(null)} onDone={done} />
  if (mode === 'adjust') return <Adjust customer={data.customer} onClose={() => setMode(null)} onDone={done} />

  const c = data?.customer
  return (
    <Modal title={c ? `${c.name} · ${c.code}` : 'Customer'} onClose={onClose} wide>
      {error && <div className="form-error">{error}</div>}
      {!data ? <p className="muted">Loading…</p> : (
        <>
          <div className="cust-head">
            <div>
              <div className="mono">{c.phone}</div>
              <div className="muted">{c.address || 'Address not collected yet'}</div>
              <div className="muted small">{[c.email, c.dob && `Born ${c.dob}`].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="balance">
              <div className="stat-label">Coin balance</div>
              <div className="balance-val">{c.coin_balance}</div>
            </div>
          </div>
          <div className="mini-stats">
            <span>Bills <b>{data.stats.bills}</b></span>
            <span>Spent <b>{inr(data.stats.spent)}</b></span>
            <span>Recharged <b>{inr(data.stats.recharged)}</b></span>
            <span>Coins used <b>{data.stats.redeemed}</b></span>
          </div>
          <div className="modal-actions left">
            {counter && <button className="btn btn-primary" disabled={!zone} onClick={() => setMode('recharge')}>+ Recharge coins</button>}
            {counter && <button className="btn btn-orange" disabled={!zone || c.coin_balance <= 0} onClick={() => setMode('redeem')}>Redeem for rides</button>}
            {counter && <button className="btn" onClick={() => setMode('edit')}>{c.address ? 'Edit details' : 'Add address'}</button>}
            {isAdmin && <button className="btn" onClick={() => setMode('adjust')}>Adjust coins</button>}
          </div>

          {counter && !zone && <p className="muted small">Choose a zone in the sidebar to recharge or redeem.</p>}
          <h2 className="sub-h">Coin history</h2>
          {data.transactions.length === 0 ? <p className="muted">No coin activity yet.</p> : (
            <table className="table clickable">
              <thead><tr><th>Date</th><th>Type</th><th>Details</th><th>Zone</th><th>By</th><th className="num">Coins</th><th className="num">Balance</th></tr></thead>
              <tbody>
                {data.transactions.map((t) => (
                  <tr key={t.id} onClick={() => setSlip({ customer: c, txns: [t] })} title="Click to reprint">
                    <td className="nowrap">{fmtDateTime(t.created_at)}</td>
                    <td><span className={`pill tx-${t.type}`}>{TYPE_LABEL[t.type]}</span></td>
                    <td className="clip">
                      {t.type === 'recharge' && `${inr(t.amount_paid)} by ${t.payment_mode?.toUpperCase()}`}
                      {t.type === 'redeem' && t.items?.map((i) => `${i.name} × ${i.qty}`).join(', ')}
                      {(t.type === 'bonus' || t.type === 'adjust') && t.note}
                    </td>
                    <td className="nowrap">{t.zone?.name || '—'}</td>
                    <td className="nowrap">{t.user?.name}</td>
                    <td className={`num ${t.coins < 0 ? 'neg-txt' : 'pos-txt'}`}>{t.coins > 0 ? '+' : ''}{t.coins}</td>
                    <td className="num">{t.balance_after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </Modal>
  )
}

function Recharge({ customer, onClose, onDone }) {
  const [amount, setAmount] = useState('')
  const [pay, setPay] = useState('cash')
  const [rate, setRate] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/settings').then((s) => setRate(Number(s.coins_per_rupee) || 1)).catch(() => {})
  }, [])

  const amt = Number(amount) || 0
  const coins = Math.floor(amt * rate)

  const submit = async () => {
    if (amt < 1) return setError('Enter the recharge amount.')
    setBusy(true); setError('')
    try {
      const res = await api(`/customers/${customer.id}/recharge`, { method: 'POST', body: { amount: amt, payment_mode: pay } })
      onDone(res.customer, res.transactions)
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={`Recharge · ${customer.name}`} onClose={onClose}>
      <div className="quick">
        {[100, 200, 500, 1000, 2000].map((v) => (
          <button key={v} className={amt === v ? 'active' : ''} onClick={() => setAmount(String(v))}>₹{v}</button>
        ))}
      </div>
      <label className="lbl">Amount (₹)
        <input className="field" autoFocus inputMode="decimal" value={amount} onChange={(e) => { setError(''); setAmount(e.target.value.replace(/[^\d.]/g, '')) }} placeholder="Other amount" />
      </label>
      <div className="seg">
        {[['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card']].map(([k, l]) => (
          <button key={k} className={pay === k ? 'active' : ''} onClick={() => setPay(k)}>{l}</button>
        ))}
      </div>
      <div className="sum-box">
        <div className="sum-row"><span>Coins</span><span>{coins}</span></div>
        <div className="sum-row total"><span>New balance</span><span>{customer.coin_balance + coins}</span></div>
      </div>
      {error && <div className="form-error">{error}</div>}
      <button className="btn-signin" disabled={busy || amt < 1} onClick={submit}>{busy ? 'Saving…' : `Collect ${inr(amt)} & add ${coins} coins`}</button>
    </Modal>
  )
}

function Redeem({ customer, onClose, onDone }) {
  const [rides, setRides] = useState([])
  const [cart, setCart] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/products', { query: { active: 1 } }).then((ps) => setRides(ps.filter((p) => p.coin_price))).catch((e) => setError(e.message))
  }, [])

  const total = rides.reduce((s, r) => s + (cart[r.id] || 0) * r.coin_price, 0)
  const left = customer.coin_balance - total
  const setQty = (id, n) => { setError(''); setCart((c) => { const x = { ...c }; if (n <= 0) delete x[id]; else x[id] = Math.min(99, n); return x }) }

  const submit = async () => {
    setBusy(true); setError('')
    try {
      const items = Object.entries(cart).map(([product_id, qty]) => ({ product_id: Number(product_id), qty }))
      const res = await api(`/customers/${customer.id}/redeem`, { method: 'POST', body: { items } })
      onDone(res.customer, [res.transaction])
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={`Redeem rides · ${customer.name}`} onClose={onClose} wide>
      {rides.length === 0 && <p className="muted">No rides have a coin price yet. An admin can set one in Items.</p>}
      <div className="tiles small">
        {rides.map((r) => {
          const n = cart[r.id] || 0
          return (
            <div key={r.id} className={`tile ${n ? 'picked' : ''}`} style={{ '--c': r.category?.color || '#f59e0b' }}>
              <button className="tile-hit" onClick={() => setQty(r.id, n + 1)} disabled={left < r.coin_price}>
                <span className="tile-name">{r.name}</span>
                <span className="tile-price">{r.coin_price} coins</span>
              </button>
              {n > 0 && (
                <div className="qty tile-qty">
                  <button onClick={() => setQty(r.id, n - 1)} aria-label="Less">−</button>
                  <input value={n} readOnly />
                  <button onClick={() => setQty(r.id, n + 1)} disabled={left < r.coin_price} aria-label="More">+</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="sum-box">
        <div className="sum-row"><span>Balance</span><span>{customer.coin_balance}</span></div>
        <div className="sum-row"><span>Coins for rides</span><span>−{total}</span></div>
        <div className={`sum-row total ${left < 0 ? 'neg' : ''}`}><span>Balance after</span><span>{left}</span></div>
      </div>
      {error && <div className="form-error">{error}</div>}
      <button className="btn-signin btn-orange-fill" disabled={busy || total === 0 || left < 0} onClick={submit}>{busy ? 'Saving…' : `Redeem ${total} coins`}</button>
    </Modal>
  )
}

function Adjust({ customer, onClose, onDone }) {
  const [coins, setCoins] = useState('')
  const [dir, setDir] = useState(1)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    try {
      const res = await api(`/customers/${customer.id}/adjust`, { method: 'POST', body: { coins: dir * Number(coins), reason } })
      onDone(res.customer, [res.transaction])
    } catch (err) { setError(err.message) }
  }

  return (
    <Modal title={`Adjust coins · ${customer.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="seg two">
          <button type="button" className={dir === 1 ? 'active' : ''} onClick={() => setDir(1)}>Add coins</button>
          <button type="button" className={dir === -1 ? 'active' : ''} onClick={() => setDir(-1)}>Remove coins</button>
        </div>
        <label>Coins<input className="field" autoFocus inputMode="numeric" value={coins} onChange={(e) => setCoins(e.target.value.replace(/\D/g, ''))} /></label>
        <label>Reason *<input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Ride stopped midway" /></label>
        <p className="muted small">Current balance {customer.coin_balance} → {customer.coin_balance + dir * (Number(coins) || 0)}</p>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!Number(coins) || !reason.trim()}>Save adjustment</button>
        </div>
      </form>
    </Modal>
  )
}
