import { useCallback, useEffect, useState } from 'react'
import { api, fmtDateTime, inr, isMobile, today } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import CoinSlip from '../components/CoinSlip'
import PhoneInput, { cleanPhone, phoneProblem } from '../components/PhoneInput'

const EMPTY = { name: '', phone: '', address: '', email: '', dob: '' }
const TYPE_LABEL = { recharge: 'Recharge', bonus: 'Bonus', redeem: 'Rides', adjust: 'Adjustment' }
const TYPE_PILL = { recharge: 'pill-blue', bonus: 'pill-green', redeem: 'pill-orange', adjust: 'pill-violet' }

// Shared styling (was .form label / .row-2 / .modal-actions / .sum-row … in the old stylesheet)
const muted = 'my-[1em] text-muted'
const mutedSmall = 'my-[1em] text-[0.82rem] text-muted'
const clickable = '[&_tbody_tr]:cursor-pointer [&_tbody_tr:hover]:bg-white/3'
const label = 'mb-3.5 block text-[0.88rem] font-semibold [&_.field]:mt-1.5'
const row2 = 'grid grid-cols-2 gap-3 max-xs:grid-cols-1'
const modalActions = 'mt-[18px] flex justify-end gap-2.5'
const segBtn = 'rounded-lg border border-line-2 bg-surface p-2.5 font-bold'
const segOn = 'border-orange bg-orange/14 text-amber-200'
const sumBox = 'mt-3 mb-1 rounded-xl border border-line bg-white/3 px-3.5 py-2.5'
const sumRow = 'flex items-center justify-between py-1 tabular-nums'
const sumTotal = 'flex items-center justify-between py-2 font-head text-[1.2rem] tabular-nums'
const qtyBtn = 'h-8 w-[30px] border-0 bg-surface font-extrabold hover:bg-[#142036] max-md:size-[38px]'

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

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <input className="field w-auto min-w-[200px] flex-1 max-md:min-w-0 max-md:flex-[1_1_140px]" autoFocus placeholder="Search by customer ID (HB-C00001), phone or name" value={q}
          onChange={(e) => { setPage(1); setQ(e.target.value) }} />
      </div>
      {error && <div className="form-error">{error}</div>}

      <section className="panel">
        {!list ? <p className={muted}>Loading…</p> : list.data.length === 0 ? (
          <div className="flex flex-col items-start gap-2.5">
            <p className={muted}>{q ? 'No customer found.' : 'No customers registered yet.'}</p>
            {counter && q && <button className="btn btn-primary" onClick={() => setForm({ ...EMPTY, phone: /^[\d\s+-]+$/.test(q) ? q : '', name: /^[\d\s+-]+$/.test(q) ? '' : q })}>Register this customer</button>}
          </div>
        ) : (
          <table className={`table ${clickable}`}>
            <thead><tr><th>Customer ID</th><th>Name</th><th>Phone</th><th>Address</th><th className="num">Coins</th><th>Registered</th></tr></thead>
            <tbody>
              {list.data.map((c) => (
                <tr key={c.id} onClick={() => setOpenId(c.id)}>
                  <td className="mono text-sky-300">{c.code}</td><td>{c.name}</td><td className="mono">{c.phone}</td>
                  <td className="max-w-80 truncate">{c.address || <span className="pill pill-red">address missing</span>}</td>
                  <td className="num"><span className="font-extrabold text-amber-300 after:text-[0.7em] after:text-orange after:content-['_●']">{c.coin_balance}</span></td>
                  <td>{fmtDateTime(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {list && list.last_page > 1 && (
          <div className="mt-3.5 flex items-center justify-between">
            <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-muted">Page {list.current_page} of {list.last_page} · {list.total} customers</span>
            <button className="btn btn-sm" disabled={page >= list.last_page} onClick={() => setPage(page + 1)}>Next</button>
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
        <div className={modalActions}>
          <button className="btn" onClick={() => window.print()}>Print slip</button>
          <button className="btn btn-primary" autoFocus onClick={() => onSaved(welcome.customer)}>Open customer</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={f.id ? 'Edit customer' : 'New customer'} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <div className={row2}>
          <label className={label}>Phone number *<PhoneInput autoFocus={!f.phone} value={f.phone} onChange={(v) => { setError(''); setF({ ...f, phone: v }) }} placeholder="9876543210" /></label>
          <label className={label}>Name *<input className="field" autoFocus={!!f.phone} value={f.name} onChange={set('name')} /></label>
        </div>
        <label className={label}>Address *<textarea className="field" rows={2} value={f.address || ''} onChange={set('address')} placeholder="House, street, place" /></label>
        <div className={row2}>
          <label className={label}>Email<input className="field" type="email" value={f.email || ''} onChange={set('email')} /></label>
          <label className={label}>Date of birth<input className="field" type="date" max={today()} value={f.dob || ''} onChange={set('dob')} /></label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className={modalActions}>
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
        <div className={modalActions}>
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
      {!data ? <p className={muted}>Loading…</p> : (
        <>
          <div className="flex items-start justify-between gap-4 max-md:flex-wrap">
            <div>
              <div className="mono">{c.phone}</div>
              <div className="text-muted">{c.address || 'Address not collected yet'}</div>
              <div className="text-[0.82rem] text-muted">{[c.email, c.dob && `Born ${c.dob}`].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="rounded-[14px] border border-orange/40 bg-[linear-gradient(160deg,rgb(245_158_11/0.18),rgb(245_158_11/0.04))] px-4 py-2.5 text-right">
              <div className="stat-label">Coin balance</div>
              <div className="font-head text-[2.1rem] leading-[1.1] font-black text-amber-200">{c.coin_balance}</div>
            </div>
          </div>
          <div className="mt-4 mb-1 flex flex-wrap gap-x-[22px] gap-y-2 text-[0.9rem] text-muted [&_b]:ml-1 [&_b]:text-ink">
            <span>Bills <b>{data.stats.bills}</b></span>
            <span>Spent <b>{inr(data.stats.spent)}</b></span>
            <span>Recharged <b>{inr(data.stats.recharged)}</b></span>
            <span>Coins used <b>{data.stats.redeemed}</b></span>
          </div>
          <div className="mt-[18px] flex flex-wrap justify-start gap-2.5">
            {counter && <button className="btn btn-primary" disabled={!zone} onClick={() => setMode('recharge')}>+ Recharge coins</button>}
            {counter && <button className="btn btn-orange" disabled={!zone || c.coin_balance <= 0} onClick={() => setMode('redeem')}>Redeem for rides</button>}
            {counter && <button className="btn" onClick={() => setMode('edit')}>{c.address ? 'Edit details' : 'Add address'}</button>}
            {isAdmin && <button className="btn" onClick={() => setMode('adjust')}>Adjust coins</button>}
          </div>

          {counter && !zone && <p className={mutedSmall}>Choose a zone in the sidebar to recharge or redeem.</p>}
          <h2 className="mt-[22px] mb-2 text-base font-bold">Coin history</h2>
          {data.transactions.length === 0 ? <p className={muted}>No coin activity yet.</p> : (
            <table className={`table ${clickable}`}>
              <thead><tr><th>Date</th><th>Type</th><th>Details</th><th>Zone</th><th>By</th><th className="num">Coins</th><th className="num">Balance</th></tr></thead>
              <tbody>
                {data.transactions.map((t) => (
                  <tr key={t.id} onClick={() => setSlip({ customer: c, txns: [t] })} title="Click to reprint">
                    <td className="whitespace-nowrap">{fmtDateTime(t.created_at)}</td>
                    <td><span className={`pill ${TYPE_PILL[t.type] || ''}`}>{TYPE_LABEL[t.type]}</span></td>
                    <td className="max-w-80 truncate">
                      {t.type === 'recharge' && `${inr(t.amount_paid)} by ${t.payment_mode?.toUpperCase()}`}
                      {t.type === 'redeem' && t.items?.map((i) => `${i.name} × ${i.qty}`).join(', ')}
                      {(t.type === 'bonus' || t.type === 'adjust') && t.note}
                    </td>
                    <td className="whitespace-nowrap">{t.zone?.name || '—'}</td>
                    <td className="whitespace-nowrap">{t.user?.name}</td>
                    <td className={`num font-bold ${t.coins < 0 ? 'text-red' : 'text-green'}`}>{t.coins > 0 ? '+' : ''}{t.coins}</td>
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
      <div className="mb-3 grid grid-cols-5 gap-1.5 max-xs:grid-cols-3">
        {[100, 200, 500, 1000, 2000].map((v) => (
          <button key={v} className={`rounded-lg border px-1 py-2.5 font-bold ${amt === v ? 'border-blue bg-blue/15' : 'border-line-2 bg-surface'}`} onClick={() => setAmount(String(v))}>₹{v}</button>
        ))}
      </div>
      <label className="mb-2.5 block text-[0.88rem] font-semibold [&_.field]:mt-1.5">Amount (₹)
        <input className="field" autoFocus inputMode="decimal" value={amount} onChange={(e) => { setError(''); setAmount(e.target.value.replace(/[^\d.]/g, '')) }} placeholder="Other amount" />
      </label>
      <div className="my-2 grid grid-cols-3 gap-1.5">
        {[['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card']].map(([k, l]) => (
          <button key={k} className={`${segBtn} ${pay === k ? segOn : ''}`} onClick={() => setPay(k)}>{l}</button>
        ))}
      </div>
      <div className={sumBox}>
        <div className={sumRow}><span>Coins</span><span>{coins}</span></div>
        <div className={`${sumTotal} font-black`}><span>New balance</span><span>{customer.coin_balance + coins}</span></div>
      </div>
      {error && <div className="form-error">{error}</div>}
      <button className="btn-cta" disabled={busy || amt < 1} onClick={submit}>{busy ? 'Saving…' : `Collect ${inr(amt)} & add ${coins} coins`}</button>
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
      {rides.length === 0 && <p className={muted}>No rides have a coin price yet. An admin can set one in Items.</p>}
      <div className="mb-2 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 max-xl:gap-2.5 max-xs:gap-2">
        {rides.map((r) => {
          const n = cart[r.id] || 0
          return (
            <div key={r.id} className={`relative flex min-h-[108px] flex-col gap-1.5 rounded-[14px] border border-t-[3px] border-line border-t-(--c) bg-panel px-4 pt-4 pb-3.5 text-left [transition:transform_0.08s,border-color_0.15s] hover:border-(--c) active:scale-98 max-md:min-h-24 max-md:px-3 max-md:pt-3.5 max-md:pb-3 ${n ? 'shadow-[inset_0_0_0_2px_var(--c)]' : ''}`} style={{ '--c': r.category?.color || '#f59e0b' }}>
              <button className="flex flex-1 cursor-pointer flex-col gap-1.5 text-left outline-none disabled:cursor-not-allowed disabled:opacity-50" onClick={() => setQty(r.id, n + 1)} disabled={left < r.coin_price}>
                <span className="pr-[26px] leading-tight font-bold">{r.name}</span>
                <span className="mt-auto font-head text-[1.1rem] font-extrabold text-(--c) max-xs:text-base">{r.coin_price} coins</span>
              </button>
              {n > 0 && (
                <div className="mt-2 flex items-center self-start overflow-hidden rounded-lg border border-line-2">
                  <button className={qtyBtn} onClick={() => setQty(r.id, n - 1)} aria-label="Less">−</button>
                  <input className="h-8 w-[38px] border-0 bg-transparent text-center font-bold text-ink outline-none max-md:h-[38px] max-md:w-10 max-md:text-base" value={n} readOnly />
                  <button className={qtyBtn} onClick={() => setQty(r.id, n + 1)} disabled={left < r.coin_price} aria-label="More">+</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className={sumBox}>
        <div className={sumRow}><span>Balance</span><span>{customer.coin_balance}</span></div>
        <div className={sumRow}><span>Coins for rides</span><span>−{total}</span></div>
        <div className={`${sumTotal} ${left < 0 ? 'font-bold text-red' : 'font-black'}`}><span>Balance after</span><span>{left}</span></div>
      </div>
      {error && <div className="form-error">{error}</div>}
      <button className="btn-cta from-amber-400 to-amber-500 text-[#1a1205] shadow-[0_12px_30px_rgb(245_158_11/0.25)]" disabled={busy || total === 0 || left < 0} onClick={submit}>{busy ? 'Saving…' : `Redeem ${total} coins`}</button>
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
      <form onSubmit={submit}>
        <div className="mt-2 mb-3.5 grid grid-cols-2 gap-1.5">
          <button type="button" className={`${segBtn} ${dir === 1 ? segOn : ''}`} onClick={() => setDir(1)}>Add coins</button>
          <button type="button" className={`${segBtn} ${dir === -1 ? segOn : ''}`} onClick={() => setDir(-1)}>Remove coins</button>
        </div>
        <label className={label}>Coins<input className="field" autoFocus inputMode="numeric" value={coins} onChange={(e) => setCoins(e.target.value.replace(/\D/g, ''))} /></label>
        <label className={label}>Reason *<input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Ride stopped midway" /></label>
        <p className={mutedSmall}>Current balance {customer.coin_balance} → {customer.coin_balance + dir * (Number(coins) || 0)}</p>
        {error && <div className="form-error">{error}</div>}
        <div className={modalActions}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!Number(coins) || !reason.trim()}>Save adjustment</button>
        </div>
      </form>
    </Modal>
  )
}
