import { useState } from 'react'
import { api } from '../api'
import Modal from './Modal'

export const EMPTY_ITEM = { name: '', code: '', hsn_sac: '', price: '', coin_price: '', gst_rate: 18, category_id: '', is_active: true }

/** Add / edit a ride or item (admin only). Calls onSaved with the saved product. */
export default function ItemForm({ item, cats, zones = [], title, onClose, onSaved }) {
  const [edit, setEdit] = useState(item)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k, v) => setEdit({ ...edit, [k]: v })

  const save = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const body = { ...edit, zone_id: edit.zone_id || null, category_id: edit.category_id || null, price: Number(edit.price), gst_rate: Number(edit.gst_rate), coin_price: edit.coin_price === '' || edit.coin_price == null ? null : Number(edit.coin_price) }
    try {
      const saved = await api(edit.id ? `/products/${edit.id}` : '/products', { method: edit.id ? 'PUT' : 'POST', body })
      onSaved(saved)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={title || (edit.id ? 'Edit item' : 'New item')} onClose={onClose}>
      <form onSubmit={save} className="form">
        <label>Name<input className="field" required autoFocus value={edit.name} onChange={(e) => set('name', e.target.value)} /></label>
        <div className="row-2">
          <label>Price incl. GST (₹)<input className="field" required inputMode="decimal" value={edit.price} onChange={(e) => set('price', e.target.value.replace(/[^\d.]/g, ''))} /></label>
          <label>GST rate
            <select className="field" value={edit.gst_rate} onChange={(e) => set('gst_rate', e.target.value)}>
              {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
            </select>
          </label>
        </div>
        <label>Coin price<input className="field" inputMode="numeric" value={edit.coin_price ?? ''} placeholder="Leave empty if it can't be paid with coins"
          onChange={(e) => set('coin_price', e.target.value.replace(/\D/g, ''))} /></label>
        <div className="row-2">
          <label>Code<input className="field" value={edit.code || ''} onChange={(e) => set('code', e.target.value)} /></label>
          <label>SAC / HSN<input className="field" value={edit.hsn_sac || ''} onChange={(e) => set('hsn_sac', e.target.value)} /></label>
        </div>
        <label>Zone *
          <select className="field" required value={edit.zone_id || ''} onChange={(e) => set('zone_id', e.target.value)}>
            <option value="">Choose zone</option>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
        </label>
        <label>Category
          <select className="field" value={edit.category_id} onChange={(e) => set('category_id', e.target.value)}>
            <option value="">— None —</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={edit.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Show on the billing screen</label>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}
