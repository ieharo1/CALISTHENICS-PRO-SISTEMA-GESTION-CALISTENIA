import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CreditCard, Pencil, Plus, Receipt, Wallet } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { date, money, PAYMENT_STATUS } from '../../lib/format'
import { useMembership } from '../../store/session'
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Pagination, Stat, Tabs, Textarea, Toggle } from '../../components/ui'

const COLORS = ['#F97316', '#22C55E', '#A855F7', '#06B6D4', '#EAB308', '#EF4444', '#3B82F6', '#EC4899']

function PlanModal({ plan, onClose, onSaved }) {
  const [form, setForm] = useState(plan || { name: '', description: '', price: '', duration_days: 30, visits_limit: '', includes_classes: true, color: COLORS[0], is_active: true })
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = async () => {
    setSaving(true)
    try {
      const body = { ...form, visits_limit: form.visits_limit || null }
      if (plan) await api.patch(`/plans/${plan.id}/`, body)
      else await api.post('/plans/', body)
      toast.success('Plan guardado')
      onSaved()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={plan ? 'Editar plan' : 'Nuevo plan'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="Nombre"><Input value={form.name} onChange={set('name')} placeholder="Ej. Mensual estudiante" /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Precio"><Input type="number" step="0.01" min="0" value={form.price} onChange={set('price')} /></Field>
          <Field label="Duración (días)"><Input type="number" min="1" value={form.duration_days} onChange={set('duration_days')} /></Field>
          <Field label="Visitas" hint="Vacío = ilimitado"><Input type="number" min="1" value={form.visits_limit ?? ''} onChange={set('visits_limit')} /></Field>
        </div>
        <Field label="Descripción"><Textarea rows={2} value={form.description} onChange={set('description')} /></Field>
        <div>
          <span className="label">Color</span>
          <div className="flex gap-2">
            {COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-ink-900 ${form.color === c ? 'ring-2 ring-white' : ''}`} style={{ background: c }} aria-label={c} />
            ))}
          </div>
        </div>
        <Toggle checked={form.includes_classes} onChange={(v) => setForm({ ...form, includes_classes: v })} label="Incluye clases grupales" />
        <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="A la venta" description="Si lo apagas, no aparece al vender." />
      </div>
    </Modal>
  )
}

function Plans({ currency }) {
  const { data, reload } = useApi('/plans/')
  const [editing, setEditing] = useState(null)
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={() => setEditing({})}>Nuevo plan</Button></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(data || []).map((p) => (
          <Card key={p.id} className={!p.is_active ? 'opacity-60' : ''}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: p.color }} /><h3 className="font-semibold text-white">{p.name}</h3></div>
              <button onClick={() => setEditing(p)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-800 hover:text-white" aria-label="Editar plan"><Pencil className="h-4 w-4" /></button>
            </div>
            <p className="mt-3 font-display text-3xl font-semibold text-white">{money(p.price, currency)}</p>
            <p className="text-sm text-ink-400">{p.duration_days} días · {p.visits_limit ? `${p.visits_limit} visitas` : 'acceso libre'}</p>
            {p.description && <p className="mt-3 text-sm text-ink-400">{p.description}</p>}
            <div className="mt-4 flex items-center gap-2">
              <Badge tone="brand">{p.active_subscriptions} activas</Badge>
              {!p.is_active && <Badge>Fuera de venta</Badge>}
              {p.includes_classes && <Badge tone="blue">Con clases</Badge>}
            </div>
          </Card>
        ))}
      </div>
      {editing && <PlanModal plan={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  )
}

function Sales({ currency }) {
  const [page, setPage] = useState(1)
  const { data } = useApi('/subscriptions/', { page })
  return (
    <Card pad={false} className="overflow-hidden">
      {data?.results.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-ink-800 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr><th className="px-5 py-3 font-medium">Socio</th><th className="px-3 py-3 font-medium">Plan</th><th className="px-3 py-3 font-medium">Periodo</th><th className="px-3 py-3 font-medium">Total</th><th className="px-3 py-3 font-medium">Pago</th></tr>
            </thead>
            <tbody>
              {data.results.map((s) => (
                <tr key={s.id} className="table-row">
                  <td className="px-5 py-3"><Link to={`/socios/${s.member.id}`} className="font-medium text-white hover:underline">{s.member.name}</Link></td>
                  <td className="px-3 py-3"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: s.plan.color }} />{s.plan.name}{s.status !== 'active' && <Badge className="ml-2">{s.status_display}</Badge>}</td>
                  <td className="px-3 py-3 text-ink-300">{date(s.start_date)} → {date(s.end_date)}</td>
                  <td className="px-3 py-3 font-semibold text-white">{money(s.total_due, currency)}</td>
                  <td className="px-3 py-3"><Badge tone={PAYMENT_STATUS[s.payment_status].tone}>{PAYMENT_STATUS[s.payment_status].label}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="p-6"><Empty icon={CreditCard} title="Aún no hay ventas" /></div>}
      <div className="px-5 pb-4"><Pagination page={page} count={data?.count} onChange={setPage} /></div>
    </Card>
  )
}

function Payments({ currency }) {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('en-CA')
  const [range, setRange] = useState({ from: first, to: now.toLocaleDateString('en-CA') })
  const [page, setPage] = useState(1)
  const { data } = useApi('/payments/', { ...range, page })
  const { data: summary } = useApi('/payments/summary/', range)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Desde"><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="Hasta"><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total cobrado" value={money(summary?.total, currency)} icon={Wallet} hint={`${summary?.count ?? 0} pagos`} />
        {(summary?.by_method || []).slice(0, 3).map((m) => <Stat key={m.method} label={m.label} value={money(m.total, currency)} icon={Receipt} tone="purple" hint={`${m.count} pagos`} />)}
      </div>
      <Card pad={false} className="overflow-hidden">
        {data?.results.length ? (
          <table className="w-full text-sm">
            <thead className="border-b border-ink-800 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr><th className="px-5 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Socio</th><th className="hidden px-3 py-3 font-medium sm:table-cell">Concepto</th><th className="px-3 py-3 font-medium">Forma</th><th className="px-5 py-3 text-right font-medium">Monto</th></tr>
            </thead>
            <tbody>
              {data.results.map((p) => (
                <tr key={p.id} className="table-row">
                  <td className="px-5 py-3 text-ink-300">{date(p.paid_on)}</td>
                  <td className="px-3 py-3"><Link to={`/socios/${p.member.id}`} className="text-white hover:underline">{p.member.name}</Link></td>
                  <td className="hidden px-3 py-3 text-ink-400 sm:table-cell">{p.plan_name || 'Pago suelto'}{p.reference && ` · ${p.reference}`}</td>
                  <td className="px-3 py-3"><Badge>{p.method_display}</Badge></td>
                  <td className="px-5 py-3 text-right font-semibold text-white">{money(p.amount, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="p-6"><Empty icon={Receipt} title="No hay pagos en estas fechas" /></div>}
        <div className="px-5 pb-4"><Pagination page={page} count={data?.count} onChange={setPage} /></div>
      </Card>
    </div>
  )
}

export default function Billing() {
  const [tab, setTab] = useState('plans')
  const currency = useMembership()?.gym.currency || 'USD'
  return (
    <div>
      <PageHeader title="Membresías y pagos" subtitle="Planes a la venta, membresías vendidas y caja. Los cobros se registran a mano: el sistema no cobra tarjetas." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'plans', label: 'Planes' }, { value: 'sales', label: 'Membresías vendidas' }, { value: 'payments', label: 'Pagos' }]} />
      {tab === 'plans' && <Plans currency={currency} />}
      {tab === 'sales' && <Sales currency={currency} />}
      {tab === 'payments' && <Payments currency={currency} />}
    </div>
  )
}
