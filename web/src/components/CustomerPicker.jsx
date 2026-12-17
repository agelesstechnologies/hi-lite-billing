import { useEffect, useRef, useState } from 'react'
import { api, custCode } from '../api'

/**
 * Pick a registered customer by phone or name. Free text is never accepted as a customer:
 * the bill only gets a customer chosen from the dropdown.
 */
export default function CustomerPicker({ value, onChange, onRegister }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const boxRef = useRef(null)
  const inputRef = useRef(null)
  const seq = useRef(0)

  // Search registered customers as the cashier types (debounced; stale answers ignored).
  useEffect(() => {
    if (!open) return
    const term = q.trim()
    const mine = ++seq.current
    setLoading(true)
    const t = setTimeout(async () => {
      try {
        const res = await api('/customers', { query: { q: term } })
        if (seq.current === mine) { setResults(res.data.slice(0, 8)); setActive(0) }
      } catch {
        if (seq.current === mine) setResults([])
      } finally {
        if (seq.current === mine) setLoading(false)
      }
    }, 180)
    return () => clearTimeout(t)
  }, [q, open])

  useEffect(() => {
    const close = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const choose = (c) => {
    onChange(c)
    setQ('')
    setOpen(false)
  }

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (open && results[active]) choose(results[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  if (value) {
    return (
      <div className="picked-cust">
        <div className="pc-main">
          <div className="pc-name">{value.name} <span className="cust-id">{value.code || custCode(value.id)}</span></div>
          <div className="pc-sub"><span className="mono">{value.phone}</span> · <b>{value.coin_balance}</b> coins</div>
        </div>
        <button className="link" onClick={() => { onChange(null); setTimeout(() => { setOpen(true); inputRef.current?.focus() }, 0) }}>Change</button>
      </div>
    )
  }

  const term = q.trim()
  const digits = term.replace(/\D/g, '')
  return (
    <div className="cust-picker" ref={boxRef}>
      <input
        ref={inputRef}
        className="field sm"
        placeholder="Customer ID, phone or name *"
        aria-label="Customer (choose a registered customer)"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value.replace(/[^\p{L}\d .'-]/gu, '').slice(0, 60)); setOpen(true) }}
        onKeyDown={onKey}
      />
      {open && (
        <div className="cp-menu" role="listbox">
          {results.map((c, i) => (
            <button
              key={c.id}
              role="option"
              aria-selected={i === active}
              className={`cp-item ${i === active ? 'active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
            >
              <span className="cp-name">{c.name} <span className="cust-id">{c.code}</span></span>
              <span className="cp-phone mono">{c.phone}</span>
              <span className="cp-coins">{c.coin_balance} coins</span>
            </button>
          ))}
          {!loading && results.length === 0 && (
            <div className="cp-empty">
              <span>{term ? 'No registered customer matches.' : 'No customers registered yet.'}</span>
              <button className="btn sm btn-primary" onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setOpen(false); onRegister(/^\d+$/.test(digits) && digits === term.replace(/\s/g, '') ? digits : '', /\d/.test(term) ? '' : term) }}>
                + Register customer
              </button>
            </div>
          )}
          {loading && results.length === 0 && <div className="cp-empty muted">Searching…</div>}
        </div>
      )}
    </div>
  )
}
