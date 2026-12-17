import { useEffect, useMemo, useRef, useState } from 'react'
import { api, inr } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import Receipt from '../components/Receipt'
import ItemForm, { EMPTY_ITEM } from '../components/ItemForm'
import { CustomerForm } from './Customers'
import CustomerPicker from '../components/CustomerPicker'
import PaymentModal from '../components/PaymentModal'

export default function Pos() {
  const { can, zone, zoneName, zones } = useAuth()
  const billing = can('cashier')          // only Ride1 / Ride2 cashiers bill
  const manage = can('admin', 'manager')  // admin & manager add / edit rides here
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState([]) // [{product, qty}]
  const [paying, setPaying] = useState(false) // the Collect payment popup is open
  const [cartOpen, setCartOpen] = useState(false) // phones: the bill slides up as a sheet
  const [discount, setDiscount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const [adding, setAdding] = useState(null)
  const [known, setKnown] = useState(null) // the registered customer chosen for this bill
  const [registering, setRegistering] = useState(null) // { phone, name } prefill for the register form
  const searchRef = useRef(null)

  useEffect(() => {
    api('/products', { query: { active: 1 } }).then(setProducts).catch((e) => setError(e.message))
    api('/categories').then((c) => setCategories(c.filter((x) => x.is_active)))
    searchRef.current?.focus()
  }, [])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return products.filter((p) =>
      (cat === 'all' || p.category_id === cat) &&
      (!term || p.name.toLowerCase().includes(term) || (p.code || '').toLowerCase().includes(term)))
  }, [products, cat, q])

  const gross = cart.reduce((s, l) => s + l.product.price * l.qty, 0)
  const count = cart.reduce((n, l) => n + l.qty, 0)
  const inCart = (id) => cart.find((l) => l.product.id === id)?.qty || 0
  const disc = Math.min(Number(discount) || 0, gross)
  const total = Math.round(gross - disc)

  const add = (product) => {
    setError('')
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === product.id)
      if (i === -1) return [...c, { product, qty: 1 }]
      return c.map((l, j) => (j === i ? { ...l, qty: Math.min(999, l.qty + 1) } : l))
    })
  }
  const setQty = (id, qty) =>
    setCart((c) => (qty <= 0 ? c.filter((l) => l.product.id !== id) : c.map((l) => (l.product.id === id ? { ...l, qty: Math.min(999, qty) } : l))))

  const reset = () => {
    setCart([]); setDiscount(''); setKnown(null); setError(''); setCartOpen(false)
    searchRef.current?.focus()
  }

  const openPayment = () => {
    if (!cart.length) return
    if (!known) { setError('Choose a registered customer for this bill.'); return }
    setError(''); setPaying(true)
  }

  // payment: { payment_mode, amount_received?, upi_amount?, cash_amount?, upi_method? } from the popup
  const charge = async (payment) => {
    setBusy(true); setError('')
    try {
      const inv = await api('/invoices', {
        method: 'POST',
        body: {
          items: cart.map((l) => ({ product_id: l.product.id, qty: l.qty })),
          ...payment,
          discount: disc || undefined,
          customer_name: known.name,
          customer_phone: known.phone,
        },
      })
      setPaying(false)
      setDone(inv)
      reset()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  // Admin: new rides default to the open category tab, else the rides category.
  const startAdd = () => {
    const ridesCat = categories.find((c) => /ride/i.test(c.name))
    setAdding({ ...EMPTY_ITEM, zone_id: zone, name: q.trim(), category_id: cat !== 'all' ? cat : ridesCat?.id || '' })
  }
  const onAdded = (p) => {
    setAdding(null)
    // Show it if it's active and in the zone being viewed; an edit may have moved or hidden it.
    const visible = p.is_active && (!zone || String(p.zone_id) === String(zone))
    setProducts((list) => [...list.filter((x) => x.id !== p.id), ...(visible ? [p] : [])].sort((a, b) => a.name.localeCompare(b.name)))
    setQ('')
  }
  const openTile = (p) => (billing ? add(p) : manage && setAdding({ ...p, zone_id: p.zone_id || '', category_id: p.category_id || '', coin_price: p.coin_price ?? '' }))

  const onSearchKey = (e) => {
    if (billing && e.key === 'Enter' && shown.length > 0) { add(shown[0]); setQ('') }
  }

  return (
    <div className={`pos ${billing ? '' : 'catalog-only'} ${cartOpen ? 'cart-open' : ''}`}>
      <section className="pos-catalog">
        <div className="pos-search">
          <input ref={searchRef} className="field" placeholder={billing ? 'Search item or code — press Enter to add the first match' : 'Search rides and items — click one to edit it'}
            value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} />
          {manage && <button className="btn btn-primary" onClick={startAdd}>+ Add ride</button>}
        </div>
        <div className="cat-tabs">
          <button className={cat === 'all' ? 'active' : ''} onClick={() => setCat('all')}>All</button>
          {categories.map((c) => (
            <button key={c.id} className={cat === c.id ? 'active' : ''} style={{ '--c': c.color }} onClick={() => setCat(c.id)}>{c.name}</button>
          ))}
        </div>
        <div className="tiles">
          {shown.map((p) => (
            <button key={p.id} className="tile" style={{ '--c': p.category?.color || '#f59e0b' }} onClick={() => openTile(p)} title={billing ? 'Add to bill' : 'Edit ride'}>
              {billing && inCart(p.id) > 0 && <span className="tile-badge">{inCart(p.id)}</span>}
              <span className="tile-name">{p.name}</span>
              <span className="tile-foot">
                <span className="tile-price">{inr(p.price)}</span>
                {p.code && <span className="tile-code">{p.code}</span>}
              </span>
            </button>
          ))}
          {shown.length === 0 && <p className="muted">No items match.</p>}
        </div>
      </section>

      {billing && (
        <>
          <div className="cart-scrim" onClick={() => setCartOpen(false)} />
          {/* Phones / small tablets: sticky bar that opens the bill sheet */}
          <button className={`cart-bar ${count ? '' : 'empty'}`} onClick={() => setCartOpen(true)}>
            <span className="cart-bar-count">{count}</span>
            <span className="cart-bar-text">{count ? `${count} ticket${count === 1 ? '' : 's'} · View bill` : 'Bill is empty · tap a ride'}</span>
            <b>{inr(total)}</b>
          </button>
        </>
      )}

      {billing && (
      <aside className="pos-cart" aria-label="Current bill">
        <div className="sheet-grip" onClick={() => setCartOpen(false)} />
        <div className="panel-head"><h2>Current bill{zone && <span className="zone-chip">{zoneName(zone)}</span>}</h2>
          <span className="cart-head-actions">
            {cart.length > 0 && <button className="link" onClick={reset}>Clear</button>}
            <button className="icon-btn sheet-close" onClick={() => setCartOpen(false)} aria-label="Close bill">✕</button>
          </span>
        </div>
        {!zone && <div className="form-error">Choose a zone in the sidebar to bill. Items and bills belong to one zone.</div>}
        <div className="cart-lines">
          {cart.length === 0 && <p className="muted center">Tap an item to add it.</p>}
          {cart.map((l) => (
            <div key={l.product.id} className="cart-line">
              <div className="cl-name">{l.product.name}<span className="muted">{inr(l.product.price)}</span></div>
              <div className="qty">
                <button onClick={() => setQty(l.product.id, l.qty - 1)} aria-label="Less">−</button>
                <input value={l.qty} inputMode="numeric" onChange={(e) => setQty(l.product.id, parseInt(e.target.value.replace(/\D/g, '') || '0', 10))} />
                <button onClick={() => setQty(l.product.id, l.qty + 1)} aria-label="More">+</button>
              </div>
              <div className="cl-amt">{inr(l.product.price * l.qty)}</div>
            </div>
          ))}
        </div>

        <div className="cart-foot">
          <CustomerPicker value={known} onChange={(c) => { setError(''); setKnown(c) }}
            onRegister={(phone, name) => setRegistering({ phone, name })} />
          <div className="sum-row"><span>Gross</span><span>{inr(gross)}</span></div>
          {can('admin') && (
            <div className="sum-row"><span>Discount ₹</span>
              <input className="field sm num-in" inputMode="decimal" value={discount} placeholder="0" onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))} />
            </div>
          )}
          <div className="sum-row total"><span>Total</span><span>{inr(total)}</span></div>
          <div className="pay-hint">💳 Pay by <b>Cash</b>, <b>UPI</b> (QR / desk standee), <b>Card</b> or <b>Mixed</b> (UPI + Cash)</div>
          {error && !paying && <div className="form-error">{error}</div>}
          <button className="btn-signin pay-open" disabled={!cart.length || !known || !zone || busy} onClick={openPayment}>
            <span>Collect Payment · {inr(total)}</span><span>→</span>
          </button>
        </div>
      </aside>
      )}

      {paying && (
        <PaymentModal total={total} busy={busy} error={error} summary={billSummary(cart)}
          onClose={() => { setPaying(false); setError('') }} onPay={charge} />
      )}

      {registering && (
        <CustomerForm initial={{ name: registering.name || '', phone: registering.phone || '', address: '', email: '', dob: '' }}
          onClose={() => setRegistering(null)}
          onSaved={(c) => { setRegistering(null); setKnown(c); setError('') }} />
      )}

      {adding && (
        <ItemForm item={adding} cats={categories} zones={zones} title={adding?.id ? 'Edit ride' : 'Add new ride'} onClose={() => setAdding(null)} onSaved={onAdded} />
      )}

      {done && (
        <Modal title="Bill saved" onClose={() => setDone(null)}>
          <Receipt invoice={done} />
          <div className="modal-actions">
            <button className="btn" onClick={() => window.print()}>Print receipt</button>
            <button className="btn btn-primary" autoFocus onClick={() => setDone(null)}>Next bill</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// "Giant swing · 1 ticket" for one ride, else "3 items · 5 tickets".
function billSummary(cart) {
  const qty = cart.reduce((n, l) => n + l.qty, 0)
  const tickets = `${qty} ticket${qty === 1 ? '' : 's'}`
  return cart.length === 1 ? `${cart[0].product.name} · ${tickets}` : `${cart.length} items · ${tickets}`
}
