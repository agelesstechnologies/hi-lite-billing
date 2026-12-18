import { useEffect, useState } from 'react'
import { api, custCode, fmtDateTime, inr, today } from '../api'
import { useAuth } from '../auth'

const FILTER_LABEL = 'flex items-center gap-1.5 text-[0.88rem] text-muted'
const tabCls = (on) => `rounded-lg border px-[18px] py-[9px] font-bold ${on ? 'border-orange bg-orange/14 text-amber-200' : 'border-line-2 bg-surface'}`
const STATS = 'mb-[18px] grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3.5 max-xs:grid-cols-2 max-xs:gap-2.5'
const STAT_ACCENT = 'stat border-orange/40 bg-[linear-gradient(160deg,rgb(245_158_11/0.14),var(--color-panel)_60%)]'
const GRID_2 = 'grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] gap-x-[18px] max-md:grid-cols-1'
const PRINT_ONLY = 'hidden print:mb-3 print:block'
// Report root: on paper, panels/stats turn white with grey borders and muted text goes dark grey.
const REPORT = 'print-area print:w-full print:text-black'
  + ' print:[&_.panel]:border-[#bbb] print:[&_.panel]:bg-white print:[&_.panel]:text-black print:[&_.panel]:break-inside-avoid'
  + ' print:[&_.stat]:border-[#bbb] print:[&_.stat]:bg-white print:[&_.stat]:bg-none print:[&_.stat]:text-black print:[&_.stat]:break-inside-avoid'
  + ' print:[&_.text-muted]:text-[#333] print:[&_.stat-label]:text-[#333] print:[&_.stat-sub]:text-[#333] print:[&_th]:text-[#333]'

const monthStart = () => today().slice(0, 8) + '01'

function toCsv(rows, cols) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [cols.map(([, h]) => esc(h)).join(','), ...rows.map((r) => cols.map(([k]) => esc(r[k])).join(','))].join('\n')
}
function download(name, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function Reports() {
  const { zone, zoneName } = useAuth()
  const zoneLabel = zone ? zoneName(zone) : 'All zones'
  const [tab, setTab] = useState('sales')
  const [range, setRange] = useState({ from: monthStart(), to: today() })
  const [data, setData] = useState(null)
  const [cust, setCust] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setError('')
    if (tab === 'sales') api('/reports/sales', { query: range }).then(setData).catch((e) => setError(e.message))
    else api('/reports/customers', { query: range }).then(setCust).catch((e) => setError(e.message))
  }, [range, tab])

  const exportCustomers = () => download(`customers_${range.from}_${range.to}.csv`, toCsv(
    cust.customers.map((c) => ({ ...c, code: c.code || custCode(c.id), registered: fmtDateTime(c.created_at) })),
    [['code', 'Customer ID'], ['name', 'Name'], ['phone', 'Phone'], ['address', 'Address'], ['email', 'Email'], ['dob', 'Date of birth'], ['coin_balance', 'Coin balance'], ['registered', 'Registered']],
  ))

  const s = data?.summary
  return (
    <div className="page">
      <div className="page-head">
        <div><div className="eyebrow">{tab === 'sales' ? 'SALES & GST' : 'CUSTOMERS & COINS'}</div><h1>Reports</h1></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => window.print()}>Print</button>
          {tab === 'customers' && cust && <button className="btn" onClick={exportCustomers}>Export customer details CSV</button>}
          {tab === 'sales' && data && <button className="btn" onClick={() => download(`items_${range.from}_${range.to}.csv`, toCsv(data.by_item, [['name', 'Item'], ['qty', 'Qty'], ['amount', 'Amount']]))}>Export items CSV</button>}
        </div>
      </div>
      <div className="mb-3.5 inline-grid grid-cols-[auto_auto] gap-1.5">
        <button className={tabCls(tab === 'sales')} onClick={() => setTab('sales')}>Sales &amp; GST</button>
        <button className={tabCls(tab === 'customers')} onClick={() => setTab('customers')}>Customers &amp; coins</button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2.5 [&_.field]:w-auto max-md:[&_.field]:min-w-0 max-md:[&_.field]:flex-[1_1_140px]">
        <label className={FILTER_LABEL}>From <input type="date" className="field field-sm" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
        <label className={FILTER_LABEL}>To <input type="date" className="field field-sm" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
        <button className="btn btn-sm" onClick={() => setRange({ from: today(), to: today() })}>Today</button>
        <button className="btn btn-sm" onClick={() => setRange({ from: monthStart(), to: today() })}>This month</button>
      </div>
      {error && <div className="form-error">{error}</div>}
      {tab === 'customers' && cust && <CustomersReport d={cust} range={range} zoneLabel={zoneLabel} />}
      {tab === 'sales' && data && (
        <div className={REPORT}>
          <h2 className={PRINT_ONLY}>HiLITE Boulevard sales report · {zoneLabel} · {range.from} to {range.to}</h2>
          <div className={STATS}>
            <div className={STAT_ACCENT}><div className="stat-label">Net sales</div><div className="stat-value">{inr(s.total)}</div><div className="stat-sub">{s.bills} bills · {data.cancelled} cancelled</div></div>
            <div className="stat"><div className="stat-label">Gross</div><div className="stat-value">{inr(s.gross)}</div><div className="stat-sub">Discounts {inr(s.discount)}</div></div>
            <div className="stat"><div className="stat-label">Taxable value</div><div className="stat-value">{inr(s.taxable)}</div></div>
            <div className="stat"><div className="stat-label">GST collected</div><div className="stat-value">{inr(Number(s.cgst) + Number(s.sgst))}</div><div className="stat-sub">CGST {inr(s.cgst)} · SGST {inr(s.sgst)}</div></div>
          </div>
          <div className={GRID_2}>
            <Table title="By payment mode" rows={data.by_payment} cols={[['payment_mode', 'Mode'], ['bills', 'Bills', 'num'], ['total', 'Amount', 'money']]} />
            <Table title="By cashier" rows={data.by_cashier} cols={[['name', 'Cashier'], ['bills', 'Bills', 'num'], ['total', 'Amount', 'money']]} />
            <Table title="GST summary" rows={data.by_gst_rate} cols={[['gst_rate', 'Rate %'], ['taxable', 'Taxable', 'money'], ['tax', 'GST', 'money']]} />
            <Table title="By day" rows={data.by_day} cols={[['day', 'Date'], ['bills', 'Bills', 'num'], ['total', 'Amount', 'money']]} />
          </div>
          <Table title="Item-wise sales" rows={data.by_item} cols={[['name', 'Item'], ['qty', 'Qty', 'num'], ['amount', 'Amount', 'money']]} />
        </div>
      )}
    </div>
  )
}

function CustomersReport({ d, range, zoneLabel }) {
  const s = d.summary
  return (
    <div className={REPORT}>
      <h2 className={PRINT_ONLY}>HiLITE Boulevard customers &amp; coins · {zoneLabel} · {range.from} to {range.to}</h2>
      <div className={STATS}>
        <div className={STAT_ACCENT}><div className="stat-label">New customers</div><div className="stat-value">{s.new_customers}</div><div className="stat-sub">{s.total_customers} registered in total</div></div>
        <div className="stat"><div className="stat-label">Recharge collected</div><div className="stat-value">{inr(s.recharge_amount)}</div><div className="stat-sub">{s.recharges} recharges · {s.coins_sold} coins</div></div>
        <div className="stat"><div className="stat-label">Bonus coins given</div><div className="stat-value">{s.bonus_coins}</div></div>
        <div className="stat"><div className="stat-label">Coins redeemed</div><div className="stat-value">{s.coins_redeemed}</div><div className="stat-sub">Adjustments {s.adjusted_coins > 0 ? '+' : ''}{s.adjusted_coins}</div></div>
        <div className="stat"><div className="stat-label">Unused coins (all customers)</div><div className="stat-value">{s.outstanding_coins}</div><div className="stat-sub">Balance held right now</div></div>
      </div>
      <div className={GRID_2}>
        <Table title="Recharges by payment mode" rows={d.recharge_by_mode} cols={[['payment_mode', 'Mode'], ['count', 'Recharges', 'num'], ['coins', 'Coins', 'num'], ['amount', 'Amount', 'money']]} />
        <Table title="Rides redeemed with coins" rows={d.redeem_by_ride} cols={[['name', 'Ride'], ['qty', 'Rides', 'num'], ['coins', 'Coins', 'num']]} />
        <Table title="By cashier" rows={d.by_cashier} cols={[['name', 'Cashier'], ['customers', 'Customers', 'num'], ['recharge_amount', 'Recharged', 'money'], ['coins_redeemed', 'Coins redeemed', 'num']]} />
      </div>
      <section className="panel">
        <h2>Customer details collected ({d.customers.length})</h2>
        {d.customers.length === 0 ? <p className="text-muted">No new customers in this period.</p> : (
          <table className="table">
            <thead><tr><th>Customer ID</th><th>Name</th><th>Phone</th><th>Address</th><th>Email</th><th>Birthday</th><th className="num">Coins</th><th>Registered</th></tr></thead>
            <tbody>
              {d.customers.map((c) => (
                <tr key={c.id}>
                  <td className="mono">{c.code || custCode(c.id)}</td><td>{c.name}</td><td className="mono">{c.phone}</td>
                  <td>{c.address || <span className="pill pill-red">missing</span>}</td>
                  <td>{c.email}</td><td>{c.dob}</td><td className="num">{c.coin_balance}</td><td>{fmtDateTime(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function Table({ title, rows, cols }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="text-muted">No data.</p> : (
        <table className="table">
          <thead><tr>{cols.map(([k, h, t]) => <th key={k} className={t ? 'num' : ''}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}>{cols.map(([k, , t]) => <td key={k} className={t ? 'num' : ''}>{t === 'money' ? inr(r[k]) : r[k]}</td>)}</tr>
          ))}</tbody>
        </table>
      )}
    </section>
  )
}
