import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api, { errorMessage } from '../lib/api'
import { useApi } from '../lib/useApi'
import { cx, money, PAY_METHODS } from '../lib/format'
import { useMembership } from '../store/session'
import { Button, Field, Input, Modal, Select, Toggle } from './ui'

/** Vender o renovar una membresía, con el pago opcional en el mismo paso. */
export default function SellMembership({ open, onClose, member, onDone }) {
  const { data: plans } = useApi(open ? '/plans/' : null)
  const currency = useMembership()?.gym.currency || 'USD'
  const [form, setForm] = useState({ plan_id: '', start_date: '', discount: '0', pay: true, method: 'cash', amount: '', reference: '' })
  const [saving, setSaving] = useState(false)
  const active = (plans || []).filter((p) => p.is_active)
  const plan = active.find((p) => String(p.id) === String(form.plan_id))
  const total = plan ? Math.max(0, Number(plan.price) - Number(form.discount || 0)) : 0

  useEffect(() => {
    if (open && active.length && !form.plan_id) setForm((f) => ({ ...f, plan_id: active[0].id }))
  }, [open, plans])
  useEffect(() => setForm((f) => ({ ...f, amount: total ? total.toFixed(2) : '' })), [form.plan_id, form.discount, plans])

  const submit = async () => {
    setSaving(true)
    try {
      const body = { member_id: member.id, plan_id: form.plan_id, discount: form.discount || 0 }
      if (form.start_date) body.start_date = form.start_date
      if (form.pay && Number(form.amount) > 0) body.payment = { amount: form.amount, method: form.method, reference: form.reference }
      const { data } = await api.post('/subscriptions/', body)
      toast.success(`Membresía ${data.plan.name} registrada para ${member.name || member.user?.full_name}`)
      onDone?.(data)
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Vender membresía" subtitle={member?.name || member?.user?.full_name} size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving} disabled={!plan}>Registrar {plan ? `· ${money(total, currency)}` : ''}</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {active.map((p) => (
          <button key={p.id} type="button" onClick={() => setForm({ ...form, plan_id: p.id })}
            className={cx('rounded-2xl border p-4 text-left transition', String(form.plan_id) === String(p.id) ? 'border-brand bg-brand/10' : 'border-ink-700 hover:border-ink-600')}>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
              <span className="font-semibold text-white">{p.name}</span>
            </div>
            <p className="mt-2 font-display text-2xl font-semibold text-white">{money(p.price, currency)}</p>
            <p className="text-xs text-ink-400">{p.duration_days} días{p.visits_limit ? ` · ${p.visits_limit} visitas` : ' · acceso libre'}</p>
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Empieza" hint="Vacío: hoy, o al terminar la membresía vigente.">
          <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
        </Field>
        <Field label="Descuento">
          <Input type="number" min="0" step="0.01" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
        </Field>
      </div>
      <div className="mt-5 rounded-2xl border border-ink-800 bg-ink-850 p-4">
        <Toggle checked={form.pay} onChange={(v) => setForm({ ...form, pay: v })} label="Registrar el pago ahora" description="Puedes dejarlo pendiente y cobrarlo después." />
        {form.pay && (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Monto"><Input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label="Forma de pago">
              <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                {Object.entries(PAY_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Referencia"><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="N.º de transferencia" /></Field>
          </div>
        )}
      </div>
    </Modal>
  )
}
