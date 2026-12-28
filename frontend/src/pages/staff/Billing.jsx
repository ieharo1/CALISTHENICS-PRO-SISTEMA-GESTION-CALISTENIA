import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CreditCard, Crown, FileCheck2, MapPin, Pencil, Plus, Receipt, Wallet } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { date, money, PAYMENT_STATUS } from '../../lib/format'
import { useBranch, useCan, useMembership } from '../../store/session'
import InvoiceModal from '../../components/InvoiceModal'
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Pagination, Stat, Tabs, Textarea, Toggle } from '../../components/ui'

const COLORS = ['#F97316', '#22C55E', '#A855F7', '#06B6D4', '#EAB308', '#EF4444', '#3B82F6', '#EC4899']

function PlanModal({ plan, onClose, onSaved }) {
  const [form, setForm] = useState(plan ? { ...plan, branch_ids: plan.branch_ids || [] } : { name: '', description: '', price: '', duration_days: 30, visits_limit: '', includes_classes: true, color: COLORS[0], is_active: true, branch_ids: [], is_vip: false, perks: '' })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const { branches } = useBranch()
  const toggleBranch = (id) => setForm({ ...form, branch_ids: form.branch_ids.includes(id) ? form.branch_ids.filter((x) => x !== id) : [...form.branch_ids, id] })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = async () => {
    setSaving(true)
    setErrors({})
    try {
      const body = { ...form, visits_limit: form.visits_limit || null }
      if (plan) await api.patch(`/plans/${plan.id}/`, body)
      else await api.post('/plans/', body)
      toast.success('Plan guardado')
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
    <Modal open onClose={onClose} title={plan ? 'Editar plan' : 'Nuevo plan'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="Nombre" error={errors.name?.[0]}><Input value={form.name} onChange={set('name')} placeholder="Ej. Mensual estudiante" /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Precio" error={errors.price?.[0]}><Input type="number" step="0.01" min="0" value={form.price} onChange={set('price')} /></Field>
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
        {branches.length > 1 && (
          <div>
            <span className="label">Sedes donde vale</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setForm({ ...form, branch_ids: [] })} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${form.branch_ids.length === 0 ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white'}`}>Todas</button>
              {branches.map((b) => (
                <button key={b.id} type="button" onClick={() => toggleBranch(b.id)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${form.branch_ids.includes(b.id) ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white'}`}>{b.name}</button>
              ))}
            </div>
          </div>
        )}
        <Toggle checked={form.includes_classes} onChange={(v) => setForm({ ...form, includes_classes: v })} label="Incluye clases grupales" />
        <Toggle checked={form.is_vip} onChange={(v) => setForm({ ...form, is_vip: v })} label="Plan VIP" description="El socio ve su pase dorado y recepción lo reconoce al entrar." />
        {form.is_vip && <Field label="Beneficios VIP" hint="Uno por línea. Se muestran al socio."><Textarea rows={3} value={form.perks} onChange={set('perks')} placeholder={'Toalla y casillero\nInvitado gratis al mes\nReserva de clases 48 h antes'} /></Field>}
        <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="A la venta" description="Si lo apagas, no aparece al vender." />
      </div>
    </Modal>
  )
}

function Plans({ currency }) {
  const can = useCan()
  const { data, reload } = useApi('/plans/')
  const [editing, setEditing] = useState(null)
  return (
    <>
      {can('plans.manage') && <div className="mb-4 flex justify-end"><Button icon={Plus} onClick={() => setEditing({})}>Nuevo plan</Button></div>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(data || []).map((p) => (
          <Card key={p.id} className={!p.is_active ? 'opacity-60' : ''}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: p.color }} /><h3 className="font-semibold text-white">{p.name}</h3>{p.is_vip && <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-ink-950"><Crown className="h-3 w-3" />VIP</span>}</div>
              {can('plans.manage') && <button onClick={() => setEditing(p)} className="rounded-lg p-1.5 text-ink-500 hover:bg-white/[0.06] hover:text-white" aria-label="Editar plan"><Pencil className="h-4 w-4" /></button>}
            </div>
            <p className="kpi mt-3">{money(p.price, currency)}</p>
            <p className="text-sm text-ink-400">{p.duration_days} días · {p.visits_limit ? `${p.visits_limit} visitas` : 'acceso libre'}</p>
            {p.description && <p className="mt-3 text-sm text-ink-400">{p.description}</p>}
            {p.perks_list?.length > 0 && <ul className="mt-3 space-y-1 text-sm text-amber-100/90">{p.perks_list.map((x) => <li key={x} className="flex gap-2"><Crown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />{x}</li>)}</ul>}
            <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-500"><MapPin className="h-3.5 w-3.5" />{p.branch_names?.length ? `Vale en ${p.branch_names.join(', ')}` : 'Vale en todas las sedes'}</p>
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
            <thead className="border-b border-white/[0.06] text-left text-xs font-medium text-ink-500">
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
  const can = useCan()
  const navigate = useNavigate()
  const { data: inv } = useApi(can('invoices.manage') ? '/invoices/settings/' : null)
  const invoicing = !!inv?.enabled && inv.problems?.length === 0
  const [invoiceFor, setInvoiceFor] = useState(null)
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('en-CA')
  const [range, setRange] = useState({ from: first, to: now.toLocaleDateString('en-CA') })
  const [page, setPage] = useState(1)
  const { data, reload } = useApi('/payments/', { ...range, page })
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
            <thead className="border-b border-white/[0.06] text-left text-xs font-medium text-ink-500">
              <tr><th className="px-5 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Socio</th><th className="hidden px-3 py-3 font-medium sm:table-cell">Concepto</th><th className="px-3 py-3 font-medium">Forma</th><th className="px-3 py-3 text-right font-medium">Monto</th><th className="px-5 py-3 text-right font-medium">Factura</th></tr>
            </thead>
            <tbody>
              {data.results.map((p) => (
                <tr key={p.id} className="table-row">
                  <td className="px-5 py-3 text-ink-300">{date(p.paid_on)}</td>
                  <td className="px-3 py-3"><Link to={`/socios/${p.member.id}`} className="text-white hover:underline">{p.member.name}</Link></td>
                  <td className="hidden px-3 py-3 text-ink-400 sm:table-cell">{p.plan_name || 'Pago suelto'}{p.reference && ` · ${p.reference}`}</td>
                  <td className="px-3 py-3"><Badge>{p.method_display}</Badge></td>
                  <td className="px-3 py-3 text-right font-semibold text-white">{money(p.amount, currency)}</td>
                  <td className="px-5 py-3 text-right">
                    {p.invoice ? <button onClick={() => navigate(`/facturas/${p.invoice.id}`)} className="text-xs font-semibold text-sky-300 hover:underline">{p.invoice.number.slice(-9)}</button>
                      : invoicing ? <Button size="sm" variant="ghost" icon={FileCheck2} onClick={() => setInvoiceFor(p)}>Facturar</Button> : <span className="text-xs text-ink-600">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="p-6"><Empty icon={Receipt} title="No hay pagos en estas fechas" /></div>}
        <div className="px-5 pb-4"><Pagination page={page} count={data?.count} onChange={setPage} /></div>
      </Card>
      <InvoiceModal open={!!invoiceFor} onClose={() => setInvoiceFor(null)} source={invoiceFor && { kind: 'payment', id: invoiceFor.id }} total={invoiceFor?.amount} onDone={reload} />
    </div>
  )
}

export default function Billing() {
  const [tab, setTab] = useState('plans')
  const can = useCan()
  const currency = useMembership()?.gym.currency || 'USD'
  return (
    <div>
      <PageHeader title="Membresías y pagos" subtitle="Planes a la venta, membresías vendidas y caja. Los cobros se registran a mano: el sistema no cobra tarjetas." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'plans', label: 'Planes' }, { value: 'sales', label: 'Membresías vendidas' }, can('payments.view') && { value: 'payments', label: 'Pagos' }].filter(Boolean)} />
      {tab === 'plans' && <Plans currency={currency} />}
      {tab === 'sales' && <Sales currency={currency} />}
      {tab === 'payments' && <Payments currency={currency} />}
    </div>
  )
}
