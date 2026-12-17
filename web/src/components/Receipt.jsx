import { useEffect, useState } from 'react'
import { api, custCode, fmtDateTime } from '../api'

const money = (n) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

let settingsCache = null
export const resetReceiptSettings = () => { settingsCache = null }

/** 80mm thermal-style receipt. Printing shows only the element with class "print-area". */
export default function Receipt({ invoice }) {
  const [s, setS] = useState(settingsCache)
  useEffect(() => {
    if (!settingsCache) api('/settings').then((d) => { settingsCache = d; setS(d) }).catch(() => {})
  }, [])
  const st = s || { business_name: 'HiLITE Boulevard' }
  const change = invoice.payment_mode === 'cash' ? invoice.amount_received - invoice.total : 0

  return (
    <div className="receipt print-area">
      {invoice.status === 'cancelled' && <div className="r-void">CANCELLED</div>}
      <div className="r-center">
        <div className="r-title">{st.business_name}</div>
        {st.legal_name && <div>{st.legal_name}</div>}
        {st.address && <div className="r-pre">{st.address}</div>}
        {st.phone && <div>Ph: {st.phone}</div>}
        {st.gstin && <div>GSTIN: {st.gstin}</div>}
        <div className="r-tag">TAX INVOICE</div>
      </div>
      <div className="r-row"><span>Bill: {invoice.invoice_no}</span>{invoice.zone?.name && <span>{invoice.zone.name}</span>}</div>
      <div className="r-row"><span>{fmtDateTime(invoice.created_at)}</span></div>
      {invoice.customer_name && <div className="r-row"><span>Customer: {invoice.customer_name}</span>{invoice.customer_id && <span>{custCode(invoice.customer_id)}</span>}</div>}
      {invoice.customer_phone && <div className="r-row"><span>Phone: {invoice.customer_phone}</span></div>}
      <div className="r-rule" />
      <div className="r-row r-head"><span className="r-item">Item</span><span>Qty</span><span className="r-amt">Amount</span></div>
      <div className="r-rule" />
      {invoice.items.map((it) => (
        <div key={it.id} className="r-line">
          <div className="r-row"><span className="r-item">{it.name}</span><span>{it.qty}</span><span className="r-amt">{money(it.price * it.qty)}</span></div>
          <div className="r-small">@ {money(it.price)} · GST {it.gst_rate}%{it.hsn_sac ? ` · SAC/HSN ${it.hsn_sac}` : ''}</div>
        </div>
      ))}
      <div className="r-rule" />
      <div className="r-row"><span>Gross</span><span>{money(invoice.subtotal)}</span></div>
      {invoice.offer_discount > 0 && <div className="r-row"><span>Offer: {invoice.offer?.name}</span><span>-{money(invoice.offer_discount)}</span></div>}
      {invoice.discount - (invoice.offer_discount || 0) > 0.001 && <div className="r-row"><span>Discount</span><span>-{money(invoice.discount - (invoice.offer_discount || 0))}</span></div>}
      <div className="r-row r-small"><span>Taxable value</span><span>{money(invoice.taxable)}</span></div>
      <div className="r-row r-small"><span>CGST</span><span>{money(invoice.cgst)}</span></div>
      <div className="r-row r-small"><span>SGST</span><span>{money(invoice.sgst)}</span></div>
      {invoice.round_off !== 0 && <div className="r-row r-small"><span>Round off</span><span>{money(invoice.round_off)}</span></div>}
      <div className="r-rule" />
      <div className="r-row r-total"><span>TOTAL</span><span>₹{money(invoice.total)}</span></div>
      <div className="r-row"><span>Paid by {invoice.payment_mode === 'mixed' ? 'UPI + CASH' : invoice.payment_mode.toUpperCase()}{invoice.upi_method === 'qr' && invoice.payment_mode === 'upi' ? ' (QR)' : ''}</span>{invoice.payment_mode === 'cash' && <span>Recd {money(invoice.amount_received)}</span>}</div>
      {invoice.payment_mode === 'mixed' && (
        <>
          <div className="r-row r-small"><span>UPI{invoice.upi_method === 'qr' ? ' (QR)' : ''}</span><span>{money(invoice.upi_amount)}</span></div>
          <div className="r-row r-small"><span>Cash</span><span>{money(invoice.cash_amount)}</span></div>
        </>
      )}
      {change > 0 && <div className="r-row"><span>Change</span><span>{money(change)}</span></div>}
      <div className="r-rule" />
      <div className="r-center r-pre">{st.receipt_footer}</div>
      {invoice.status === 'cancelled' && <div className="r-center r-small">Reason: {invoice.cancel_reason}</div>}
    </div>
  )
}
