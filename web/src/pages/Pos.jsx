import { useEffect, useMemo, useRef, useState } from 'react'
import { api, inr } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import Receipt from '../components/Receipt'
import ItemForm, { EMPTY_ITEM } from '../components/ItemForm'
import { CustomerForm } from './Customers'
import CustomerPicker from '../components/CustomerPicker'
import PaymentModal from '../components/PaymentModal'

// Category filter pill; the active one turns white.
const catTab = (active) =>
  `rounded-full border px-3.5 py-2 text-[0.88rem] font-bold max-md:flex-none max-md:whitespace-nowrap max-md:py-[9px] ${active ? 'border-white bg-white text-surface' : 'border-line-2 bg-surface'}`
// Coloured dot (from --c) in front of a category name.
const dotBefore = "before:mr-2 before:inline-block before:size-2 before:rounded-full before:bg-(--c) before:content-['']"
const qtyBtn = 'h-8 w-[30px] border-0 bg-surface font-extrabold hover:bg-[#142036] max-md:size-[38px]'
const sumRow = 'flex items-center justify-between py-1 tabular-nums'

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
    <div className={`grid h-screen max-lg:h-[calc(100dvh-56px)] max-md:block max-md:h-auto ${billing ? 'grid-cols-[1fr_400px] max-xl:grid-cols-[1fr_340px]' : 'grid-cols-1'}`}>
      <section className={`overflow-y-auto p-6 max-xl:p-[18px] max-lg:min-h-0 max-md:overflow-visible max-md:px-3.5 max-md:pt-3.5 ${billing ? 'max-md:pb-[calc(96px+env(safe-area-inset-bottom))]' : 'max-md:pb-6'}`}>
        <div className="flex gap-2.5 max-md:flex-wrap">
          <input ref={searchRef} className="field flex-1 max-md:min-w-0 max-md:flex-[1_1_220px]" placeholder={billing ? 'Search item or code — press Enter to add the first match' : 'Search rides and items — click one to edit it'}
            value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} />
          {manage && <button className="btn btn-primary whitespace-nowrap max-xs:flex-[1_1_100%]" onClick={startAdd}>+ Add ride</button>}
        </div>
        <div className="mt-3.5 mb-[18px] flex flex-wrap gap-2 max-md:-mx-3.5 max-md:mt-3 max-md:mb-3.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-3.5 max-md:pb-1 max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden">
          <button className={catTab(cat === 'all')} onClick={() => setCat('all')}>All</button>
          {categories.map((c) => (
            <button key={c.id} className={`${catTab(cat === c.id)} ${dotBefore}`} style={{ '--c': c.color }} onClick={() => setCat(c.id)}>{c.name}</button>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3 max-xl:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] max-xl:gap-2.5 max-md:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] max-xs:grid-cols-2 max-xs:gap-2">
          {shown.map((p) => (
            <button key={p.id} className="relative flex min-h-[108px] flex-col gap-1.5 rounded-[14px] border border-t-3 border-line border-t-(--c) bg-panel px-4 pt-4 pb-3.5 text-left transition-[transform,border-color] duration-150 hover:border-(--c) active:scale-[0.98] max-md:min-h-24 max-md:px-3 max-md:pt-3.5 max-md:pb-3" style={{ '--c': p.category?.color || '#f59e0b' }} onClick={() => openTile(p)} title={billing ? 'Add to bill' : 'Edit ride'}>
              {billing && inCart(p.id) > 0 && <span className="absolute top-2 right-2 grid h-6 min-w-6 place-items-center rounded-full bg-(--c) px-[7px] text-[0.78rem] font-black text-surface shadow-[0_4px_12px_rgb(0_0_0/0.4)]">{inCart(p.id)}</span>}
              <span className="pr-[26px] leading-tight font-bold">{p.name}</span>
              <span className="mt-auto flex items-baseline justify-between gap-1.5">
                <span className="font-head text-[1.1rem] font-extrabold text-(--c) max-xs:text-base">{inr(p.price)}</span>
                {p.code && <span className="truncate text-[0.68rem] text-muted">{p.code}</span>}
              </span>
            </button>
          ))}
          {shown.length === 0 && <p className="text-muted">No items match.</p>}
        </div>
      </section>

      {billing && (
        <>
          <div className={cartOpen ? 'hidden max-md:fixed max-md:inset-0 max-md:z-44 max-md:block max-md:bg-[rgb(2_6_14/0.6)] max-md:backdrop-blur-[2px]' : 'hidden'} onClick={() => setCartOpen(false)} />
          {/* Phones / small tablets: sticky bar that opens the bill sheet */}
          <button className={`fixed right-3 bottom-[calc(12px+env(safe-area-inset-bottom))] left-3 z-35 hidden items-center gap-3 rounded-2xl px-4 py-3 text-left max-md:flex ${count ? 'border-0 bg-linear-to-b from-[#34d399] to-[#10b981] text-[#052e1f] shadow-[0_14px_34px_rgb(16_185_129/0.35),0_4px_14px_rgb(0_0_0/0.5)]' : 'border border-line-2 bg-surface-2 text-muted shadow-[0_10px_30px_rgb(0_0_0/0.5)]'}`} onClick={() => setCartOpen(true)}>
            <span className={`grid h-[30px] min-w-[30px] place-items-center rounded-[10px] px-2 font-black ${count ? 'bg-[rgb(5_46_31/0.18)]' : 'bg-white/6'}`}>{count}</span>
            <span className="min-w-0 flex-1 truncate font-bold">{count ? `${count} ticket${count === 1 ? '' : 's'} · View bill` : 'Bill is empty · tap a ride'}</span>
            <b className="font-head text-[1.15rem] tabular-nums">{inr(total)}</b>
          </button>
        </>
      )}

      {billing && (
      <aside className={`flex h-screen flex-col border-l border-line bg-sidebar p-5 max-lg:h-auto max-lg:min-h-0 max-lg:p-4 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-45 max-md:h-[min(88dvh,760px)] max-md:rounded-t-[22px] max-md:border max-md:border-b-0 max-md:border-line-2 max-md:px-4 max-md:pt-1.5 max-md:pb-[calc(14px+env(safe-area-inset-bottom))] max-md:shadow-[0_-24px_60px_rgb(0_0_0/0.6)] max-md:transition-transform max-md:duration-[260ms] max-md:ease-sheet ${cartOpen ? 'max-md:visible max-md:translate-y-0' : 'max-md:invisible max-md:translate-y-[105%]'}`} aria-label="Current bill">
        <div className="mx-auto mt-1 mb-3 hidden h-[5px] w-11 cursor-pointer rounded-full bg-line-2 max-md:block" onClick={() => setCartOpen(false)} />
        <div className="flex items-baseline justify-between"><h2 className="text-[1.1rem] font-bold">Current bill{zone && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 align-middle font-body text-[0.72rem] font-extrabold text-amber-200">{zoneName(zone)}</span>}</h2>
          <span className="flex items-center gap-2.5">
            {cart.length > 0 && <button className="link" onClick={reset}>Clear</button>}
            <button className="icon-btn hidden max-md:grid max-md:border-line max-md:bg-surface max-md:hover:bg-white/6" onClick={() => setCartOpen(false)} aria-label="Close bill">✕</button>
          </span>
        </div>
        {!zone && <div className="form-error">Choose a zone in the sidebar to bill. Items and bills belong to one zone.</div>}
        <div className="-mx-1.5 my-3 flex-1 overflow-y-auto px-1.5 max-md:min-h-[60px]">
          {cart.length === 0 && <p className="text-center text-muted">Tap an item to add it.</p>}
          {cart.map((l) => (
            <div key={l.product.id} className="grid grid-cols-[1fr_auto_86px] items-center gap-2.5 border-b border-line py-2.5 max-xs:grid-cols-[minmax(0,1fr)_auto] max-xs:gap-y-1">
              <div className="flex flex-col text-[0.92rem] font-semibold">{l.product.name}<span className="text-[0.78rem] font-medium text-muted">{inr(l.product.price)}</span></div>
              <div className="flex items-center overflow-hidden rounded-lg border border-line-2">
                <button className={qtyBtn} onClick={() => setQty(l.product.id, l.qty - 1)} aria-label="Less">−</button>
                <input className="h-8 w-[38px] border-0 bg-transparent text-center font-bold text-ink outline-none max-md:h-[38px] max-md:w-10 max-md:text-base" value={l.qty} inputMode="numeric" onChange={(e) => setQty(l.product.id, parseInt(e.target.value.replace(/\D/g, '') || '0', 10))} />
                <button className={qtyBtn} onClick={() => setQty(l.product.id, l.qty + 1)} aria-label="More">+</button>
              </div>
              <div className="text-right font-bold tabular-nums max-xs:col-span-full max-xs:text-[0.9rem] max-xs:text-muted">{inr(l.product.price * l.qty)}</div>
            </div>
          ))}
        </div>

        <div className="border-t border-line pt-3.5">
          <CustomerPicker value={known} onChange={(c) => { setError(''); setKnown(c) }}
            onRegister={(phone, name) => setRegistering({ phone, name })} />
          <div className={sumRow}><span>Gross</span><span>{inr(gross)}</span></div>
          {can('admin') && (
            <div className={sumRow}><span>Discount ₹</span>
              <input className="field field-sm w-[130px] text-right max-xs:w-[110px]" inputMode="decimal" value={discount} placeholder="0" onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))} />
            </div>
          )}
          <div className={`${sumRow} py-2 font-head text-[1.45rem] font-black max-xs:text-[1.3rem]`}><span>Total</span><span>{inr(total)}</span></div>
          <div className="mt-2.5 rounded-[10px] border border-dashed border-line-2 px-3 py-2.5 text-[0.85rem] text-slate-300 [&_b]:text-amber-200">💳 Pay by <b>Cash</b>, <b>UPI</b> (QR / desk standee), <b>Card</b> or <b>Mixed</b> (UPI + Cash)</div>
          {error && !paying && <div className="form-error">{error}</div>}
          <button className="btn-cta mt-3 flex items-center justify-between bg-linear-to-b from-[#34d399] to-[#10b981] px-5 py-[15px] text-[#052e1f] shadow-[0_12px_30px_rgb(16_185_129/0.25)]" disabled={!cart.length || !known || !zone || busy} onClick={openPayment}>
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
          <div className="mt-[18px] flex justify-end gap-2.5">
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
