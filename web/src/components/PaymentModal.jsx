import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { api, inr } from '../api'

const TABS = [
  ['cash', '💵', 'Cash', 'Collect cash'],
  ['upi', '📱', 'UPI', 'QR / Standee'],
  ['card', '💳', 'Card', 'Swipe / Tap'],
  ['mixed', '⚡', 'Mixed', 'UPI + Cash'],
]

const num = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v) || 0)
const r2 = (n) => Math.round(n * 100) / 100
const clean = (v) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

/**
 * "Collect payment" popup: Cash (with tendered + change), UPI (desk standee or a
 * dynamic QR for the exact amount), Card, and Mixed (UPI + cash split).
 * onPay receives the payment fields for POST /invoices.
 */
export default function PaymentModal({ total, summary, busy, error, onClose, onPay }) {
  const [tab, setTab] = useState('cash')
  const [received, setReceived] = useState('')
  const [upiPart, setUpiPart] = useState('')
  const [cashPart, setCashPart] = useState('')
  const [splitMethod, setSplitMethod] = useState('standee') // UPI method for the mixed split
  const [qrFor, setQrFor] = useState(null) // amount the dynamic QR is showing, or null
  const [qrImg, setQrImg] = useState('')
  const [upi, setUpi] = useState({ id: '', name: '' })
  const [localError, setLocalError] = useState('')
  const cashRef = useRef(null)

  useEffect(() => {
    api('/settings').then((s) => setUpi({ id: s.upi_id || '', name: s.upi_name || s.business_name || '' })).catch(() => {})
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  useEffect(() => {
    setLocalError(''); setQrFor(null)
    if (tab === 'cash') setTimeout(() => cashRef.current?.focus(), 0)
    if (tab === 'mixed' && upiPart === '' && cashPart === '') splitHalf()
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  // Dynamic QR: a standard UPI payment link with the exact amount, rendered as a QR image.
  useEffect(() => {
    if (qrFor === null || !upi.id) { setQrImg(''); return }
    const params = new URLSearchParams({ pa: upi.id, pn: upi.name, am: qrFor.toFixed(2), cu: 'INR', tn: summary || 'Bill payment' })
    QRCode.toDataURL(`upi://pay?${params.toString().replace(/\+/g, '%20')}`, { width: 240, margin: 1 })
      .then(setQrImg).catch(() => setQrImg(''))
  }, [qrFor, upi, summary])

  // ---- Cash ----
  const change = received === '' ? 0 : r2(num(received) - total)
  const short = received !== '' && change < 0
  const bump = (n) => setReceived(fmt(r2((received === '' ? total : num(received)) + n)))
  const payCash = () => {
    if (short) { setLocalError(`Cash received is short by ${inr(-change)}.`); return }
    onPay({ payment_mode: 'cash', amount_received: received === '' ? undefined : num(received) })
  }

  // ---- Mixed ----
  const u = r2(num(upiPart)); const c = r2(num(cashPart))
  const diff = r2(u + c - total)
  const balanced = Math.abs(diff) < 0.005 && u > 0 && c > 0
  const setUpiSide = (v) => { setUpiPart(v); setCashPart(v === '' ? '' : fmt(Math.max(0, r2(total - num(v))))) }
  const setCashSide = (v) => { setCashPart(v); setUpiPart(v === '' ? '' : fmt(Math.max(0, r2(total - num(v))))) }
  function splitHalf() { const half = r2(Math.ceil(total / 2)); setUpiPart(fmt(half)); setCashPart(fmt(r2(total - half))) }
  const upiFirst = (n) => setUpiSide(fmt(Math.min(n, total)))
  const payMixed = () => {
    if (u <= 0 || c <= 0) { setLocalError('Enter both a UPI amount and a cash amount. For a single tender use Cash or UPI.'); return }
    if (!balanced) { setLocalError(`UPI + cash must equal ${inr(total)}.`); return }
    if (splitMethod === 'qr' && qrFor === null) { setQrFor(u); return }
    onPay({ payment_mode: 'mixed', upi_amount: u, cash_amount: c, upi_method: splitMethod })
  }

  const err = localError || error
  const qrBlock = (amount) => (
    <div className="pay-qr">
      {upi.id ? (
        <>
          {qrImg ? <img src={qrImg} alt={`UPI QR for ${inr(amount)}`} /> : <div className="pay-qr-ph">Making QR…</div>}
          <div className="pay-qr-amt">{inr(amount)}</div>
          <div className="muted small">Ask the customer to scan with any UPI app. Pay to {upi.id}</div>
        </>
      ) : (
        <div className="form-error">No shop UPI ID is set. An admin can add it in Settings → Shop UPI ID. Use the desk standee for now.</div>
      )}
    </div>
  )

  return (
    <div className="modal-back pay-back" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal pay-modal" role="dialog" aria-modal="true" aria-label="Collect payment">
        <div className="pay-head">
          <div>
            <div className="eyebrow small">COLLECT PAYMENT</div>
            <h2>Choose Payment Method</h2>
            {summary && <div className="muted small">{summary}</div>}
          </div>
          <div className="pay-total"><span>PAYABLE TOTAL</span><b>{inr(total)}</b></div>
          <button className="icon-btn pay-x" onClick={onClose} disabled={busy} aria-label="Close">✕</button>
        </div>

        <div className="pay-tabs" role="tablist">
          {TABS.map(([k, icon, label, sub]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)} disabled={busy}>
              <span className="pay-ic">{icon}</span>
              <span><b>{label}</b><small>{sub}</small></span>
            </button>
          ))}
        </div>

        {tab === 'cash' && (
          <form onSubmit={(e) => { e.preventDefault(); payCash() }}>
            <div className="pay-amount"><div><span>AMOUNT TO COLLECT</span><b>{inr(total)}</b></div><em>Cash Drawer</em></div>
            <div className="pay-label"><span>Cash Received / Tendered (Optional)</span><small>Enter cash given by customer</small></div>
            <div className="pay-input">
              <span>₹</span>
              <input ref={cashRef} inputMode="decimal" placeholder="Exact amount" value={received} onChange={(e) => { setLocalError(''); setReceived(clean(e.target.value)) }} />
              {received !== '' && <button type="button" className="pay-clear" onClick={() => setReceived('')} aria-label="Clear">✕</button>}
            </div>
            <div className="pay-chips">
              <button type="button" onClick={() => setReceived(fmt(total))}>Exact Amount</button>
              {[50, 100, 500].map((n) => <button type="button" key={n} onClick={() => bump(n)}>+ ₹{n}</button>)}
            </div>
            <div className={`pay-change ${short ? 'neg' : ''}`}>
              <span>{short ? 'Short by:' : 'Change to Return:'}</span><b>{inr(Math.abs(change))}</b>
            </div>
            {err && <div className="form-error">{err}</div>}
            <button className="pay-go green" disabled={busy}>{busy ? 'Saving…' : 'Collect Cash & Complete Sale ↵'}</button>
          </form>
        )}

        {tab === 'upi' && (
          <div>
            <div className="pay-amount"><div><span>UPI AMOUNT TO COLLECT</span><b>{inr(total)}</b></div><em>Instant Bank QR</em></div>
            {qrFor === null ? (
              <>
                <div className="pay-option">
                  <div className="pay-opt-head"><span className="pay-ic">⚡</span><div><b>Counter UPI (Desk Standee)</b><small>Customer scans the desk QR · confirm once the money shows</small></div></div>
                  <button className="pay-go soft" disabled={busy} onClick={() => onPay({ payment_mode: 'upi', upi_method: 'standee' })}>
                    {busy ? 'Saving…' : 'Confirm Desk UPI (Paid) →'}
                  </button>
                </div>
                <div className="pay-option">
                  <div className="pay-opt-head"><span className="pay-ic">📱</span><div><b>Dynamic UPI QR</b><small>QR with the exact amount filled in for the customer</small></div></div>
                  <button className="pay-go green" disabled={busy} onClick={() => setQrFor(total)}>Generate Dynamic QR →</button>
                </div>
              </>
            ) : (
              <>
                {qrBlock(qrFor)}
                <div className="pay-row-btns">
                  <button className="btn" disabled={busy} onClick={() => setQrFor(null)}>← Back</button>
                  <button className="pay-go green" disabled={busy || !upi.id} onClick={() => onPay({ payment_mode: 'upi', upi_method: 'qr' })}>
                    {busy ? 'Saving…' : 'Payment Received · Complete Sale'}
                  </button>
                </div>
              </>
            )}
            {err && <div className="form-error">{err}</div>}
          </div>
        )}

        {tab === 'card' && (
          <div>
            <div className="pay-amount"><div><span>CARD AMOUNT TO CHARGE</span><b>{inr(total)}</b></div><em>Card Terminal</em></div>
            <div className="pay-option">
              <div className="pay-opt-head"><span className="pay-ic">💳</span><div><b>Card Machine</b><small>Enter {inr(total)} on the card machine, swipe / tap / insert, and wait for “Approved”</small></div></div>
            </div>
            {err && <div className="form-error">{err}</div>}
            <button className="pay-go blue" disabled={busy} onClick={() => onPay({ payment_mode: 'card' })}>{busy ? 'Saving…' : 'Card Approved · Complete Sale →'}</button>
          </div>
        )}

        {tab === 'mixed' && (
          <div>
            <div className="pay-amount"><div><span>TOTAL PAYABLE TO SPLIT</span><b className="violet">{inr(total)}</b></div><em className="violet">Split Payment</em></div>
            <div className="pay-split">
              <label className="pay-part">
                <span className="pay-part-head"><i className="tag-upi">📱 UPI</i> UPI Amount</span>
                <span className="pay-input"><span>₹</span><input inputMode="decimal" value={upiPart} disabled={qrFor !== null} onChange={(e) => { setLocalError(''); setUpiSide(clean(e.target.value)) }} /></span>
                <small className="muted">Paid via UPI / QR</small>
              </label>
              <span className="pay-plus">+</span>
              <label className="pay-part cash">
                <span className="pay-part-head"><i className="tag-cash">💵 Cash</i> Cash Amount</span>
                <span className="pay-input"><span>₹</span><input inputMode="decimal" value={cashPart} disabled={qrFor !== null} onChange={(e) => { setLocalError(''); setCashSide(clean(e.target.value)) }} /></span>
                <small className="muted">Collected in cash</small>
              </label>
            </div>
            {qrFor === null && (
              <div className="pay-chips">
                <span className="muted small">Quick Split:</span>
                <button type="button" onClick={splitHalf}>50% / 50%</button>
                {[100, 200].filter((n) => n < total).map((n) => <button type="button" key={n} onClick={() => upiFirst(n)}>₹{n} UPI + Rest</button>)}
                <button type="button" onClick={() => { setUpiPart(''); setCashPart('') }}>Reset</button>
              </div>
            )}
            <div className={`pay-balance ${balanced ? 'ok' : 'bad'}`}>
              <span className="pay-check">{balanced ? '✓' : '!'}</span>
              <div>
                <b>{balanced ? `Balanced · ${inr(total)}` : diff < 0 ? `Short by ${inr(-diff)}` : diff > 0 ? `Over by ${inr(diff)}` : 'Enter both amounts'}</b>
                <small>{inr(u)} via UPI + {inr(c)} via Cash</small>
              </div>
            </div>
            {qrFor === null ? (
              <div className="pay-option">
                <div className="small">For the UPI portion ({inr(u)}):</div>
                <div className="pay-row-btns">
                  <button className={`pay-pick ${splitMethod === 'standee' ? 'active' : ''}`} onClick={() => setSplitMethod('standee')}>⚡ Desk Standee UPI (Paid)</button>
                  <button className={`pay-pick ${splitMethod === 'qr' ? 'active' : ''}`} onClick={() => setSplitMethod('qr')}>📱 Dynamic UPI QR</button>
                </div>
              </div>
            ) : (
              <>
                {qrBlock(qrFor)}
                <button className="btn" disabled={busy} onClick={() => setQrFor(null)}>← Change split</button>
              </>
            )}
            {err && <div className="form-error">{err}</div>}
            <button className="pay-go violet" disabled={busy || !balanced || (qrFor !== null && !upi.id)} onClick={payMixed}>
              {busy ? 'Saving…'
                : splitMethod === 'qr' && qrFor === null ? `Show QR for ${inr(u)} UPI →`
                : `Confirm Mixed (${inr(u)} UPI + ${inr(c)} Cash) →`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
