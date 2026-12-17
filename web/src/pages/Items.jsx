import { useEffect, useState } from 'react'
import { api, inr } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import ItemForm, { EMPTY_ITEM } from '../components/ItemForm'

const EMPTY_CAT = { name: '', color: '#f59e0b', sort_order: 0, is_active: true }

export default function Items() {
  const { can, zone, zones } = useAuth()
  const isAdmin = can('admin')
  const canEdit = can('admin', 'manager') // add / edit rides and items
  const [items, setItems] = useState([])
  const [cats, setCats] = useState([])
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const [editCat, setEditCat] = useState(null)
  const [error, setError] = useState('')

  const load = () => {
    api('/products').then(setItems).catch((e) => setError(e.message))
    api('/categories').then(setCats)
  }
  useEffect(load, [])

  const saveCat = async (e) => {
    e.preventDefault(); setError('')
    try {
      await api(editCat.id ? `/categories/${editCat.id}` : '/categories', { method: editCat.id ? 'PUT' : 'POST', body: editCat })
      setEditCat(null); load()
    } catch (err) { setError(err.message) }
  }

  const removeCat = async () => {
    if (!confirm(`Delete category "${editCat.name}"? Its items stay, without a category.`)) return
    await api(`/categories/${editCat.id}`, { method: 'DELETE' })
    setEditCat(null); load()
  }

  const shown = items.filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()) || (i.code || '').toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="page">
      <div className="page-head">
        <div><div className="eyebrow">PRICE LIST</div><h1>Items</h1></div>
        {canEdit ? (
          <div className="actions">
            {isAdmin && <button className="btn" onClick={() => { setError(''); setEditCat(EMPTY_CAT) }}>+ Category</button>}
            <button className="btn btn-primary" onClick={() => { setError(''); setEdit({ ...EMPTY_ITEM, zone_id: zone || zones[0]?.id || '' }) }}>+ Item</button>
          </div>
        ) : <span className="pill">View only</span>}
      </div>

      <div className="cat-tabs static">
        {cats.map((c) => (
          <button key={c.id} style={{ '--c': c.color }} className={c.is_active ? '' : 'off'} disabled={!isAdmin} onClick={() => { setError(''); setEditCat(c) }}>
            {c.name} <span className="muted">{c.products_count}</span>
          </button>
        ))}
      </div>

      <section className="panel">
        <input className="field sm" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12, maxWidth: 320 }} />
        <table className={`table ${canEdit ? 'clickable' : ''}`}>
          <thead><tr><th>Item</th>{!zone && <th>Zone</th>}<th>Code</th><th>Category</th><th>SAC/HSN</th><th className="num">GST</th><th className="num">Price (incl. GST)</th><th className="num">Coins</th><th>Status</th></tr></thead>
          <tbody>
            {shown.map((i) => (
              <tr key={i.id} onClick={canEdit ? () => { setError(''); setEdit({ ...i, zone_id: i.zone_id || '', category_id: i.category_id || '', coin_price: i.coin_price ?? '' }) } : undefined} className={i.is_active ? '' : 'void'}>
                <td>{i.name}</td>{!zone && <td>{i.zone?.name}</td>}<td className="mono">{i.code}</td>
                <td>{i.category ? <span className="dot" style={{ '--c': i.category.color }}>{i.category.name}</span> : '—'}</td>
                <td>{i.hsn_sac}</td><td className="num">{i.gst_rate}%</td><td className="num">{inr(i.price)}</td><td className="num">{i.coin_price ?? <span className="muted">—</span>}</td>
                <td>{i.is_active ? <span className="pill pm-upi">active</span> : <span className="pill pill-void">hidden</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {edit && (
        <ItemForm item={edit} cats={cats} zones={zones} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />
      )}

      {editCat && (
        <Modal title={editCat.id ? 'Edit category' : 'New category'} onClose={() => setEditCat(null)}>
          <form onSubmit={saveCat} className="form">
            <label>Name<input className="field" required autoFocus value={editCat.name} onChange={(e) => setEditCat({ ...editCat, name: e.target.value })} /></label>
            <div className="row-2">
              <label>Colour<input type="color" className="field color" value={editCat.color} onChange={(e) => setEditCat({ ...editCat, color: e.target.value })} /></label>
              <label>Order<input className="field" inputMode="numeric" value={editCat.sort_order} onChange={(e) => setEditCat({ ...editCat, sort_order: Number(e.target.value.replace(/\D/g, '')) })} /></label>
            </div>
            <label className="check"><input type="checkbox" checked={editCat.is_active} onChange={(e) => setEditCat({ ...editCat, is_active: e.target.checked })} /> Show as a tab on the billing screen</label>
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              {editCat.id && <button type="button" className="btn btn-ghost-danger" onClick={removeCat}>Delete</button>}
              <button className="btn btn-primary">Save category</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
