import { useState } from 'react'
import toast from 'react-hot-toast'
import { MapPin, Pencil, Plus, Star } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx } from '../../lib/format'
import { useSession } from '../../store/session'
import { Badge, Button, ConfirmModal, Field, Input, Modal, Skeleton, Toggle } from '../../components/ui'

const COLORS = ['#F97316', '#22C55E', '#3B82F6', '#A855F7', '#EAB308', '#EF4444', '#06B6D4', '#EC4899']

function BranchModal({ branch, onClose, onSaved }) {
  const [form, setForm] = useState(branch || { name: '', address: '', city: '', phone: '', opening_hours: '', capacity: '', color: COLORS[1], is_main: false })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true)
    setErrors({})
    try {
      const body = { ...form, capacity: form.capacity || null }
      if (branch) await api.patch(`/gym/branches/${branch.id}/`, body)
      else await api.post('/gym/branches/', body)
      toast.success(branch ? 'Sede actualizada' : `Sede ${form.name} creada`)
      onSaved()
      onClose()
    } catch (e) {
      setErrors(e.response?.data?.details || {})
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={branch ? 'Editar sede' : 'Nueva sede'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={saving}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" error={errors.name?.[0]} className="sm:col-span-2"><Input value={form.name} onChange={set('name')} placeholder="Ej. Cumbayá" /></Field>
        <Field label="Dirección" className="sm:col-span-2"><Input value={form.address} onChange={set('address')} /></Field>
        <Field label="Ciudad"><Input value={form.city} onChange={set('city')} /></Field>
        <Field label="Teléfono"><Input value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Horario"><Input value={form.opening_hours} onChange={set('opening_hours')} placeholder="Lun a Vie 6:00 a 22:00" /></Field>
        <Field label="Aforo (personas)"><Input type="number" min="1" value={form.capacity ?? ''} onChange={set('capacity')} /></Field>
      </div>
      <p className="label mt-5">Color</p>
      <div className="flex flex-wrap gap-2">
        {COLORS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => setForm({ ...form, color: c })} className={cx('h-8 w-8 rounded-full ring-2 ring-offset-2 ring-offset-ink-900', form.color === c ? 'ring-white' : 'ring-transparent')} style={{ background: c }} />)}
      </div>
      <div className="mt-5"><Toggle checked={form.is_main} onChange={(v) => setForm({ ...form, is_main: v })} label="Sede principal" description="Se usa por defecto en recepción y en los socios nuevos." /></div>
    </Modal>
  )
}

export default function BranchesSettings() {
  const { data, loading, reload } = useApi('/gym/branches/', { all: 1 })
  const [editing, setEditing] = useState(null)
  const [closing, setClosing] = useState(null)
  const setMemberships = useSession((s) => s.setMemberships)
  const refreshSession = () => api.get('/auth/me/').then(({ data: me }) => setMemberships(me.memberships))
  const saved = () => { reload(); refreshSession() }
  const deactivate = async () => {
    try {
      await api.delete(`/gym/branches/${closing.id}/`)
      toast.success(`Sede ${closing.name} desactivada`)
      setClosing(null)
      saved()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const reactivate = async (b) => {
    await api.patch(`/gym/branches/${b.id}/`, { is_active: true })
    toast.success(`Sede ${b.name} activa otra vez`)
    saved()
  }
  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-400">Cada sede tiene sus socios, clases, entradas y caja. Los planes pueden valer en una o en todas.</p>
        <Button icon={Plus} onClick={() => setEditing({})}>Nueva sede</Button>
      </div>
      {loading && !data ? <Skeleton className="h-40" /> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(data || []).map((b) => (
            <div key={b.id} className={cx('card relative overflow-hidden p-5', !b.is_active && 'opacity-60')}>
              <span className="absolute inset-x-0 top-0 h-1" style={{ background: b.color }} />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 font-display text-2xl font-bold text-white">{b.name}{b.is_main && <Star className="h-4 w-4 fill-current text-amber-300" />}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-400"><MapPin className="h-3.5 w-3.5" />{[b.address, b.city].filter(Boolean).join(', ') || 'Sin dirección'}</p>
                </div>
                <button onClick={() => setEditing(b)} aria-label={`Editar ${b.name}`} className="rounded-lg p-2 text-ink-400 hover:bg-white/[0.06] hover:text-white"><Pencil className="h-4 w-4" /></button>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <p><span className="num text-[34px] leading-none text-white">{b.members_count}</span><span className="ml-1.5 text-sm text-ink-400">socios</span></p>
                <div className="flex gap-2">
                  {!b.is_active ? <Badge tone="red">Inactiva</Badge> : b.is_main ? <Badge tone="amber">Principal</Badge> : null}
                </div>
              </div>
              {b.opening_hours && <p className="mt-2 text-xs text-ink-500">{b.opening_hours}</p>}
              <div className="mt-4 border-t border-white/[0.06] pt-3 text-right">
                {b.is_active ? <button onClick={() => setClosing(b)} className="text-xs text-ink-500 hover:text-red-300">Desactivar sede</button>
                  : <button onClick={() => reactivate(b)} className="text-xs font-semibold text-brand">Activar otra vez</button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <BranchModal branch={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={saved} />}
      <ConfirmModal open={Boolean(closing)} onClose={() => setClosing(null)} onConfirm={deactivate} danger confirmLabel="Desactivar"
        title={`¿Desactivar ${closing?.name}?`} text="Dejará de aparecer para elegir. Sus socios, entradas y pagos se conservan, y puedes activarla de nuevo." />
    </div>
  )
}
