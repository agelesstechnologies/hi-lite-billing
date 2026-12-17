import { custCode, fmtDateTime, inr } from '../api'

const TITLES = { recharge: 'COIN RECHARGE', bonus: 'BONUS COINS', redeem: 'RIDE TICKET', adjust: 'COIN ADJUSTMENT' }

/** 80mm slip for one or more coin transactions of a customer (e.g. recharge + its bonus). */
export default function CoinSlip({ customer, txns, businessName = 'HiLITE Boulevard' }) {
  const main = txns[0]
  const last = txns[txns.length - 1]
  return (
    <div className="receipt print-area">
      <div className="r-center">
        <div className="r-title">{businessName}</div>
        <div className="r-tag">{TITLES[main.type]}</div>
      </div>
      <div className="r-row"><span>Ref: CT-{String(main.id).padStart(6, '0')}</span>{main.zone?.name && <span>{main.zone.name}</span>}</div>
      <div className="r-row"><span>{fmtDateTime(main.created_at)}</span><span>{main.user?.name}</span></div>
      <div className="r-row"><span>{customer.name}</span><span>{customer.code || custCode(customer.id)}</span></div>
      <div className="r-row"><span>Phone</span><span>{customer.phone}</span></div>
      <div className="r-rule" />
      {main.type === 'redeem' && main.items?.map((it) => (
        <div key={it.id} className="r-row"><span className="r-item">{it.name} × {it.qty}</span><span className="r-amt">{it.coins} coins</span></div>
      ))}
      {txns.map((t) => t.type !== 'redeem' && (
        <div key={t.id}>
          {t.type === 'recharge' && <div className="r-row"><span>Paid ({t.payment_mode?.toUpperCase()})</span><span>{inr(t.amount_paid)}</span></div>}
          <div className="r-row"><span>{t.type === 'recharge' ? 'Coins added' : t.type === 'bonus' ? `Bonus: ${t.note || ''}` : t.note}</span><span>{t.coins > 0 ? '+' : ''}{t.coins}</span></div>
        </div>
      ))}
      {main.type === 'redeem' && <div className="r-row r-total"><span>Coins used</span><span>{-main.coins}</span></div>}
      <div className="r-rule" />
      <div className="r-row r-total"><span>Balance</span><span>{last.balance_after} coins</span></div>
    </div>
  )
}
