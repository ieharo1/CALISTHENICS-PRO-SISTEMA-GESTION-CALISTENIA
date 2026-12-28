import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ArrowLeft, CalendarCheck, CreditCard, Dumbbell, HeartPulse, ListChecks, LogIn, Mail, Pause, Pencil, Phone, Play,
  Scale, Send, Target, Trash2, UserX,
} from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import NutritionTab from '../../components/NutritionPlanEditor'
import { date, FEELINGS, kg, MEMBER_STATUS, money, PAY_METHODS, PAYMENT_STATUS, shortDate, signed, timeAgo } from '../../lib/format'
import { useMembership, useRole } from '../../store/session'
import { Avatar, Badge, Button, Card, CardHeader, ConfirmModal, Empty, Modal, PageLoader, Progress, Select, Stat, Tabs, Field, Input } from '../../components/ui'
import { Heatmap, TrendChart } from '../../components/charts'
import MemberForm from '../../components/MemberForm'
import SellMembership from '../../components/SellMembership'
import MeasurementForm from '../../components/MeasurementForm'
import InviteLink from '../../components/InviteLink'

function MembershipCard({ member, reload, currency }) {
  const { isManager } = useRole()
  const [selling, setSelling] = useState(false)
  const [paying, setPaying] = useState(false)
  const sub = member.subscription
  const st = MEMBER_STATUS[member.membership_status]
  const act = async (action) => {
    try {
      await api.post(`/subscriptions/${sub.id}/${action}/`)
      toast.success(action === 'freeze' ? 'Membresía congelada' : 'Membresía reactivada')
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  return (
    <Card>
      <CardHeader title="Membresía" icon={CreditCard} action={<Badge tone={st.tone} dot>{st.label}</Badge>} />
      {sub ? (
        <>
          <div className="flex items-end justify-between">
            <div>
              <p className="font-display text-2xl font-semibold text-white">{sub.plan.name}</p>
              <p className="text-sm text-ink-400">{date(sub.start_date)} → {date(sub.end_date)}</p>
            </div>
            <p className={sub.days_left < 0 ? 'text-sm text-red-300' : 'text-sm text-ink-300'}>
              {sub.days_left < 0 ? `venció hace ${-sub.days_left} días` : `${sub.days_left} días restantes`}
            </p>
          </div>
          <Progress className="mt-3" value={Math.max(0, sub.plan.duration_days - Math.max(sub.days_left, 0))} max={sub.plan.duration_days}
            tone={sub.days_left < 0 ? 'red' : sub.days_left <= 7 ? 'amber' : 'brand'} />
          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div><p className="text-xs text-ink-500">Total</p><p className="font-semibold text-white">{money(sub.total_due, currency)}</p></div>
            <div><p className="text-xs text-ink-500">Pagado</p><p className="font-semibold text-white">{money(sub.amount_paid, currency)}</p></div>
            <div><p className="text-xs text-ink-500">Estado</p><Badge tone={PAYMENT_STATUS[sub.payment_status].tone}>{PAYMENT_STATUS[sub.payment_status].label}</Badge></div>
          </div>
          {sub.visits_limit && <p className="mt-3 text-sm text-ink-400">Visitas: <span className="font-semibold text-white">{sub.visits_used}</span> de {sub.visits_limit}</p>}
        </>
      ) : (
        <p className="text-sm text-ink-400">Todavía no tiene membresía.</p>
      )}
      {isManager && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="sm" icon={CreditCard} onClick={() => setSelling(true)}>{sub ? 'Renovar' : 'Vender membresía'}</Button>
          {sub && Number(sub.balance) > 0 && <Button size="sm" variant="secondary" onClick={() => setPaying(true)}>Cobrar saldo</Button>}
          {sub?.status === 'active' && sub.days_left >= 0 && <Button size="sm" variant="secondary" icon={Pause} onClick={() => act('freeze')}>Congelar</Button>}
          {sub?.status === 'frozen' && <Button size="sm" variant="secondary" icon={Play} onClick={() => act('unfreeze')}>Reactivar</Button>}
        </div>
      )}
      {selling && <SellMembership open onClose={() => setSelling(false)} member={{ id: member.id, name: member.user.full_name }} onDone={reload} />}
      {paying && <PaymentModal sub={sub} member={member} onClose={() => setPaying(false)} onDone={reload} currency={currency} />}
    </Card>
  )
}

function PaymentModal({ sub, member, onClose, onDone, currency }) {
  const [form, setForm] = useState({ amount: sub.balance, method: 'cash', reference: '' })
  const [saving, setSaving] = useState(false)
  const submit = async () => {
    setSaving(true)
    try {
      await api.post('/payments/', { ...form, member_id: member.id, subscription_id: sub.id })
      toast.success('Pago registrado')
      onDone()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Registrar pago" subtitle={`Saldo pendiente: ${money(sub.balance, currency)}`} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>Guardar pago</Button></>}>
      <div className="space-y-4">
        <Field label="Monto"><Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="Forma de pago">
          <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
            {Object.entries(PAY_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Referencia"><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function SummaryTab({ member, currency }) {
  const { isManager } = useRole()
  const { data: payments } = useApi(isManager ? '/payments/' : null, { member: member.id, page_size: 8 })
  const { data: checkins } = useApi('/checkins/', { member: member.id, page_size: 8 })
  const { data: subs } = useApi('/subscriptions/', { member: member.id, page_size: 10 })
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Historial de membresías" icon={CreditCard} />
        {subs?.results.length ? (
          <ul className="divide-y divide-ink-800">
            {subs.results.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <span><span className="font-medium text-white">{s.plan.name}</span> <span className="text-ink-500">· {shortDate(s.start_date)} → {shortDate(s.end_date)}</span></span>
                <span className="flex items-center gap-2">
                  {s.status !== 'active' && <Badge tone={s.status === 'frozen' ? 'blue' : 'gray'}>{s.status_display}</Badge>}
                  <Badge tone={PAYMENT_STATUS[s.payment_status].tone}>{money(s.total_due, currency)}</Badge>
                </span>
              </li>
            ))}
          </ul>
        ) : <Empty title="Sin membresías" />}
      </Card>
      <Card>
        <CardHeader title="Últimas entradas" icon={LogIn} />
        {checkins?.results.length ? (
          <ul className="divide-y divide-ink-800">
            {checkins.results.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-ink-200">{date(c.checked_in_at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                <Badge>{c.source_display}</Badge>
              </li>
            ))}
          </ul>
        ) : <Empty title="Sin entradas registradas" />}
      </Card>
      {isManager && (
        <Card className="lg:col-span-2">
          <CardHeader title="Pagos" icon={CreditCard} />
          {payments?.results.length ? (
            <ul className="divide-y divide-ink-800">
              {payments.results.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-ink-200">{date(p.paid_on)} · {p.plan_name || 'Pago suelto'}</span>
                  <span className="flex items-center gap-3"><Badge>{p.method_display}</Badge><span className="font-semibold text-white">{money(p.amount, currency)}</span></span>
                </li>
              ))}
            </ul>
          ) : <Empty title="Sin pagos registrados" />}
        </Card>
      )}
    </div>
  )
}

function TrainingTab({ member }) {
  const { data: stats } = useApi('/workouts/stats/', { member: member.id })
  const { data: assignments, reload } = useApi('/assignments/', { member: member.id, is_active: true })
  const { data: routines } = useApi('/routines/', { page_size: 100 })
  const { data: workouts } = useApi('/workouts/', { member: member.id, finished: 1, page_size: 6 })
  const [routineId, setRoutineId] = useState('')
  const current = assignments?.results[0]
  const assign = async () => {
    try {
      await api.post(`/routines/${routineId}/assign/`, { member_ids: [member.id] })
      toast.success('Rutina asignada')
      setRoutineId('')
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Entrenos" value={stats?.totals.workouts ?? '—'} icon={Dumbbell} />
        <Stat label="Este mes" value={stats?.totals.this_month ?? '—'} icon={CalendarCheck} tone="green" />
        <Stat label="Racha" value={stats ? `${stats.streak.weeks} sem` : '—'} icon={Target} tone="amber" />
        <Stat label="Series" value={stats?.totals.sets ?? '—'} icon={ListChecks} tone="purple" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Rutina asignada" icon={ListChecks} />
          {current ? (
            <Link to={`/rutinas/${current.routine.id}`} className="block rounded-xl border border-ink-800 p-4 hover:border-ink-700">
              <p className="font-semibold text-white">{current.routine.name}</p>
              <p className="text-sm text-ink-400">Desde {date(current.start_date)} · {current.routine.days_count} días por semana</p>
            </Link>
          ) : <p className="text-sm text-ink-400">Sin rutina asignada.</p>}
          <div className="mt-4 flex gap-2">
            <Select value={routineId} onChange={(e) => setRoutineId(e.target.value)}>
              <option value="">{current ? 'Cambiar por otra rutina…' : 'Elegir una rutina…'}</option>
              {(routines?.results || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Button onClick={assign} disabled={!routineId}>Asignar</Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Últimos entrenos" icon={Dumbbell} />
          {workouts?.results.length ? (
            <ul className="divide-y divide-ink-800">
              {workouts.results.map((w) => (
                <li key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span><span className="font-medium text-white">{w.title}</span> <span className="text-ink-500">· {shortDate(w.date)}</span></span>
                  <span className="text-ink-400">{w.sets_done} series · {w.duration_minutes} min {w.feeling && `· ${FEELINGS[w.feeling]}`}</span>
                </li>
              ))}
            </ul>
          ) : <Empty title="Aún no registra entrenos" />}
        </Card>
      </div>
      {stats && (
        <Card>
          <CardHeader title="Actividad del último año" icon={CalendarCheck} />
          <Heatmap days={stats.heatmap} />
        </Card>
      )}
    </div>
  )
}

function BodyTab({ member }) {
  const { data: summary, reload } = useApi('/measurements/summary/', { member: member.id, days: 365 })
  const { data: list, reload: reloadList } = useApi('/measurements/', { member: member.id, page_size: 10 })
  const [adding, setAdding] = useState(false)
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Peso corporal" icon={Scale} action={<Button size="sm" onClick={() => setAdding(true)}>Nueva evaluación</Button>} />
        {summary?.series.length ? (
          <>
            <div className="mb-3 flex gap-6 text-sm">
              <span><span className="text-ink-500">Actual </span><span className="font-semibold text-white">{kg(summary.current)}</span></span>
              <span><span className="text-ink-500">30 días </span><span className="font-semibold text-white">{signed(summary.change_30d, ' kg')}</span></span>
              {summary.goal && <span><span className="text-ink-500">Meta </span><span className="font-semibold text-white">{kg(summary.goal)}</span></span>}
            </div>
            <TrendChart data={summary.series} y="weight" goal={summary.goal} formatter={(v) => kg(v)} />
          </>
        ) : <Empty icon={Scale} title="Sin mediciones" text="Registra la primera evaluación física." />}
      </Card>
      <Card>
        <CardHeader title="Evaluaciones" icon={HeartPulse} />
        {list?.results.length ? (
          <ul className="divide-y divide-ink-800 text-sm">
            {list.results.map((m) => (
              <li key={m.id} className="py-2.5">
                <p className="font-medium text-white">{date(m.date)}</p>
                <p className="text-xs text-ink-400">
                  {[m.weight_kg && `${m.weight_kg} kg`, m.body_fat_pct && `${m.body_fat_pct}% grasa`, m.waist_cm && `cintura ${m.waist_cm} cm`].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-400">Nada todavía.</p>}
      </Card>
      {adding && <MeasurementForm open memberId={member.id} onClose={() => setAdding(false)} onSaved={() => { reload(); reloadList() }} />}
    </div>
  )
}

export default function MemberDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isManager } = useRole()
  const currency = useMembership()?.gym.currency
  const { data: member, loading, reload: reloadMember } = useApi(`/gym/members/${id}/`)
  const [rev, setRev] = useState(0)
  // al cambiar algo del socio también se recargan las pestañas de abajo
  const reload = () => {
    reloadMember()
    setRev((r) => r + 1)
  }
  const [tab, setTab] = useState('summary')
  const [editing, setEditing] = useState(false)
  const [invite, setInvite] = useState(null)
  const [removing, setRemoving] = useState(false)

  if (loading && !member) return <PageLoader />
  if (!member) return <Empty title="No encontramos a esta persona" action={<Link to="/socios"><Button variant="secondary">Volver</Button></Link>} />

  const sendInvite = async () => {
    try {
      const { data } = await api.post(`/gym/members/${member.id}/invite/`)
      setInvite({ member, invitation: data })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const checkIn = async () => {
    try {
      await api.post('/checkins/', { member_id: member.id })
      toast.success('Entrada registrada')
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const remove = async () => {
    await api.delete(`/gym/members/${member.id}/`)
    toast.success('Dado de baja')
    navigate('/socios')
  }
  const st = MEMBER_STATUS[member.membership_status]

  return (
    <div className="space-y-6">
      <Link to="/socios" className="inline-flex items-center gap-1 text-sm text-ink-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Socios</Link>
      <Card className="relative overflow-hidden">
        <div className="glow-brand absolute inset-0 opacity-60" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          <Avatar name={member.user.full_name} initials={member.user.initials} size="xl" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-white">{member.user.full_name}</h1>
              <Badge tone={st.tone} dot>{st.label}</Badge>
              {!member.is_active && <Badge tone="red"><UserX className="h-3 w-3" />De baja</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-400">
              <span>Socio {member.code}</span>
              {member.user.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{member.user.email}</span>}
              {member.user.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{member.user.phone}</span>}
              <span>Socio desde {date(member.joined_on)}</span>
              {member.last_checkin && <span>Última visita {timeAgo(member.last_checkin)}</span>}
            </div>
            {member.trainer && <p className="mt-1 text-sm text-ink-400">Entrenador: <span className="text-ink-200">{member.trainer.name}</span></p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={LogIn} onClick={checkIn}>Registrar entrada</Button>
            {isManager && <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Editar</Button>}
            {isManager && member.user.email && !member.user.has_login && <Button variant="secondary" icon={Send} onClick={sendInvite}>Invitar</Button>}
            {isManager && member.is_active && <Button variant="ghost" icon={Trash2} onClick={() => setRemoving(true)} aria-label="Dar de baja" />}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <MembershipCard member={member} reload={reload} currency={currency} />
        </div>
        <Card className="lg:col-span-2">
          <CardHeader title="Ficha" icon={HeartPulse} />
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {[
              ['Objetivos', member.goals], ['Lesiones / notas médicas', member.medical_notes],
              ['Contacto de emergencia', [member.emergency_contact, member.emergency_phone].filter(Boolean).join(' · ')],
              ['Nacimiento', member.birth_date && date(member.birth_date)], ['Documento', member.id_number],
              ['Entrenos por semana', member.weekly_goal], ['Notas internas', member.notes],
              ['Sede', member.home_branch?.name], ['Estatura e IMC', member.height_cm ? `${member.height_cm} cm${member.bmi ? `, IMC ${member.bmi.value} (${member.bmi.category.label.toLowerCase()})` : ''}` : null],
            ].map(([k, v]) => (
              <div key={k}><dt className="text-xs text-ink-500">{k}</dt><dd className="text-ink-200">{v || '—'}</dd></div>
            ))}
          </dl>
          {member.checkins_30d !== undefined && <p className="mt-4 text-xs text-ink-500">{member.checkins_30d} visitas en los últimos 30 días</p>}
        </Card>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'summary', label: 'Membresías y visitas' }, { value: 'training', label: 'Entrenamiento' }, { value: 'body', label: 'Evaluaciones' }, { value: 'nutrition', label: 'Nutrición e IMC' }]} />
      {tab === 'summary' && <SummaryTab key={rev} member={member} currency={currency} />}
      {tab === 'training' && <TrainingTab key={rev} member={member} />}
      {tab === 'body' && <BodyTab key={rev} member={member} />}
      {tab === 'nutrition' && <NutritionTab key={rev} member={member} />}

      {editing && <MemberForm open member={member} team={member.role !== 'member'} onClose={() => setEditing(false)} onSaved={reload} />}
      <InviteLink data={invite} onClose={() => setInvite(null)} />
      <ConfirmModal open={removing} onClose={() => setRemoving(false)} onConfirm={remove} danger confirmLabel="Dar de baja"
        title="¿Dar de baja a esta persona?" text="Dejará de aparecer en las listas y no podrá entrar a la app. Su historial se conserva y puedes reactivarla." />
    </div>
  )
}
