import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, fmtDateTime, inr } from '../api'
import { useAuth } from '../auth'

export default function Dashboard() {
  const { user, can, zone, zoneName } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/dashboard').then(setData).catch((e) => setError(e.message))
  }, [])

  const max = data ? Math.max(1, ...data.trend.map((t) => t.total)) : 1
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{user.role === 'cashier' ? `YOUR COUNTER TODAY · ${zoneName(zone).toUpperCase()}` : `TODAY · ${zone ? zoneName(zone).toUpperCase() : 'ALL ZONES'}`}</div>
          <h1>{greet}, {user.name.split(' ')[0]}</h1>
        </div>
        <Link to="/pos" className="btn btn-primary">{can('cashier') ? '+ New ride' : '+ Add ride'}</Link>
      </div>

      {error && <div className="form-error">{error}</div>}
      {!data ? !error && <div className="muted">Loading…</div> : (
        <>
          <div className="stats">
            <Stat label="Sales today" value={inr(data.today.sales)} accent />
            <Stat label="Bills today" value={data.today.bills} />
            <Stat label="Cash today" value={inr(data.today.cash)} sub={`${inr(data.today.card)} card · ${inr(data.today.upi)} UPI`} />
            <Stat label="This month" value={inr(data.month_sales)} />
          </div>

          <div className="grid-2">
            <section className="panel">
              <h2>Last 7 days</h2>
              <div className="bars">
                {data.trend.map((t) => (
                  <div key={t.date} className="bar-col" title={`${t.date}: ${inr(t.total)}`}>
                    <div className="bar-val">{t.total ? Math.round(t.total).toLocaleString('en-IN') : ''}</div>
                    <div className="bar" style={{ height: `${(t.total / max) * 100}%` }} />
                    <div className="bar-label">{new Date(t.date).toLocaleDateString('en-IN', { weekday: 'short' })}</div>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel">
              <h2>Top items today</h2>
              {data.top_items.length === 0 ? <p className="muted">No sales yet today.</p> : (
                <table className="table">
                  <tbody>
                    {data.top_items.map((i) => (
                      <tr key={i.name}><td>{i.name}</td><td className="num muted">× {i.qty}</td><td className="num">{inr(i.amount)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          <section className="panel">
            <div className="panel-head"><h2>Recent bills</h2><Link to="/bills" className="link">View all</Link></div>
            {data.recent.length === 0 ? <p className="muted">No bills yet.</p> : (
              <table className="table">
                <thead><tr><th>Bill no.</th><th>Time</th><th>By</th><th>Mode</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {data.recent.map((b) => (
                    <tr key={b.id}>
                      <td className="mono">{b.invoice_no}</td><td>{fmtDateTime(b.created_at)}</td>
                      <td>{b.user?.name}</td><td><span className={`pill pm-${b.payment_mode}`}>{b.payment_mode}</span></td>
                      <td className="num">{inr(b.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, sub, accent }) {
  return (
    <div className={`stat ${accent ? 'stat-accent' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}
