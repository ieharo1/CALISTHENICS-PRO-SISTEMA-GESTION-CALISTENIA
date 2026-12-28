import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { BellRing, HeartPulse, Send } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, money, parseDate, shortDate, timeAgo } from '../../lib/format'
import { Avatar, Button, Card, CardHeader, Empty, Field, Modal, PageHeader, Skeleton, Tabs, Textarea } from '../../components/ui'
import { BarsChart, FlowChart } from '../../components/charts'

const monthLabel = (v) => parseDate(v).toLocaleDateString('es-EC', { month: 'short' }).replace('.', '')
const KIND_FOR = { at_risk: 'miss_you', expiring: 'renew', lost: 'win_back' }
const KIND_LABEL = { miss_you: 'Te extrañamos', renew: 'Renueva tu plan', win_back: 'Vuelve con nosotros' }

function Kpi({ label, value, hint, tone }) {
  return (
    <Card className="p-5 sm:p-6" pad={false}>
      <p className="text-[13px] font-medium text-ink-400">{label}</p>
      <p className={cx('kpi mt-3 text-[34px]', tone)}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </Card>
  )
}

function NudgeModal({ open, kind, people, onClose, onSent }) {
  const { data: templates } = useApi(open ? '/retention/nudge/' : null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  useEffect(() => { if (open) setText('') }, [open])
  const tpl = templates?.[kind]
  const send = async () => {
    setSending(true)
    try {
      const { data } = await api.post('/retention/nudge/', { kind, member_ids: people.map((p) => p.id), message: text })
      toast.success(`Aviso enviado a ${data.sent} ${data.sent === 1 ? 'socio' : 'socios'}`)
      onSent(); onClose()
    } catch (e) { toast.error(errorMessage(e)) } finally { setSending(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={KIND_LABEL[kind]} subtitle={`Para ${people.length} ${people.length === 1 ? 'socio' : 'socios'}: ${people.slice(0, 3).map((p) => p.name.split(' ')[0]).join(', ')}${people.length > 3 ? '…' : ''}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button icon={Send} loading={sending} onClick={send}>Enviar aviso</Button></>}>
      <p className="mb-3 text-sm text-ink-400">Les llega en la app y por correo (en modo de prueba, el correo se escribe en la consola del servidor).</p>
      {tpl && <div className="mb-4 rounded-2xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/[0.06]"><p className="font-semibold text-white">{tpl.title.replace('{gym}', 'tu gimnasio').replace('{end}', 'pronto')}</p><p className="mt-1 text-ink-300">{tpl.body.replace('{name}', people[0]?.name.split(' ')[0] || '').replace('{days}', people[0]?.days_away ?? '14').replace('{plan}', people[0]?.plan || '').replace('{end}', people[0]?.end_date ? shortDate(people[0].end_date) : '')}</p></div>}
      <Field label="O escribe tu propio mensaje (opcional)" hint="Usa {nombre} y se reemplaza por el nombre de cada socio.">
        <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Hola {nombre}, esta semana tenemos clase de prueba de handstand gratis…" />
      </Field>
    </Modal>
  )
}

function PeopleList({ list, tab, selected, setSelected }) {
  if (!list.length) {
    const copy = { at_risk: 'Todos vienen seguido. Nadie está en riesgo.', expiring: 'Nadie vence en las próximas 2 semanas.', lost: 'Nadie se fue en los últimos 60 días.' }
    return <Empty icon={HeartPulse} title={copy[tab]} />
  }
  const all = list.every((p) => selected.has(p.id))
  const toggle = (id) => { const s = new Set(selected); s.has(id) ? s.delete(id) : s.add(id); setSelected(s) }
  return (
    <Card pad={false}>
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-3 text-xs text-ink-400">
        <input type="checkbox" aria-label="Elegir todos" checked={all} onChange={() => setSelected(all ? new Set() : new Set(list.map((p) => p.id)))} className="h-4 w-4 accent-[rgb(var(--brand))]" />
        <span>{selected.size ? `${selected.size} elegidos` : 'Elige a quién avisar'}</span>
      </div>
      <ul className="divide-y divide-white/[0.05]">
        {list.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-5 py-3">
            <input type="checkbox" aria-label={`Elegir a ${p.name}`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
            <Avatar name={p.name} size="sm" />
            <div className="min-w-0 flex-1">
              <Link to={`/socios/${p.id}`} className="block truncate text-sm font-semibold text-white hover:underline">{p.name}</Link>
              <p className="truncate text-xs text-ink-500">{p.plan || 'Sin plan'}{p.phone ? ` · ${p.phone}` : ''}</p>
            </div>
            <div className="text-right text-xs">
              {tab === 'at_risk' && <p className="font-semibold text-amber-300">{p.days_away === null ? 'Nunca vino' : `${p.days_away} días sin venir`}</p>}
              {tab === 'expiring' && <p className={cx('font-semibold', p.days_left <= 3 ? 'text-red-300' : 'text-amber-300')}>{p.days_left === 0 ? 'Vence hoy' : `Vence en ${p.days_left} ${p.days_left === 1 ? 'día' : 'días'}`}</p>}
              {tab === 'lost' && <p className="font-semibold text-red-300">Venció hace {p.days_since} días</p>}
              {p.last_nudge ? <p className="text-ink-500">Avisado {timeAgo(p.last_nudge.at)}</p>
                : tab === 'expiring' && p.days_away !== null && p.days_away >= 14 ? <p className="text-ink-500">Tampoco viene seguido</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default function Retention() {
  const { data, loading, reload } = useApi('/retention/')
  const [tab, setTab] = useState('at_risk')
  const [selected, setSelected] = useState(new Set())
  const [nudging, setNudging] = useState(false)
  useEffect(() => setSelected(new Set()), [tab])
  const list = data?.[tab] || []
  const people = useMemo(() => list.filter((p) => selected.has(p.id)), [list, selected])
  const m = data?.metrics
  return (
    <div>
      <PageHeader title="Retención" subtitle="Quién está dejando de venir, quién debe renovar y a quién recuperar."
        actions={<Button icon={BellRing} disabled={!people.length} onClick={() => setNudging(true)}>Avisar a {people.length || ''} {people.length === 1 ? 'socio' : 'socios'}</Button>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {m ? <>
          <Kpi label="Socios activos" value={m.active} hint={`${m.new_30d} nuevos en 30 días`} />
          {m.mrr !== undefined ? <Kpi label="Ingreso mensual recurrente" value={money(m.mrr)} hint={`${money(m.arpu)} por socio`} /> : <Kpi label="Vienen seguido" value={`${m.engaged}%`} hint="vinieron en los últimos 30 días" />}
          <Kpi label="Se fueron (30 días)" value={m.churn_30d} hint={`${String(m.churn_rate).replace('.', ',')}% de bajas`} tone={m.churn_rate > 8 ? 'text-red-300' : undefined} />
          <Kpi label="Renovaron" value={m.renewal_rate === null ? '—' : `${m.renewal_rate}%`} hint="de los planes que vencieron" />
          <Kpi label="En riesgo" value={m.at_risk} hint={`${data.risk_days}+ días sin venir`} tone={m.at_risk ? 'text-amber-300' : undefined} />
        </> : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-32" />)}
      </div>
      {data && (
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Card><CardHeader title="Socios activos" subtitle="Al cierre de cada mes" /><BarsChart data={data.trend} x="month" y="active" xFormatter={monthLabel} highlightLast height={190} formatter={(v) => `${v} socios`} /></Card>
          <Card><CardHeader title="Entraron y se fueron" subtitle="Altas y bajas por mes" /><FlowChart data={data.trend} x="month" xFormatter={monthLabel} height={190} /></Card>
        </div>
      )}
      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} tabs={[
          { value: 'at_risk', label: 'En riesgo', count: data?.at_risk.length },
          { value: 'expiring', label: 'Por renovar', count: data?.expiring.length },
          { value: 'lost', label: 'Para recuperar', count: data?.lost.length },
        ]} />
      </div>
      {loading && !data ? <Skeleton className="h-64" /> : <PeopleList list={list} tab={tab} selected={selected} setSelected={setSelected} />}
      <NudgeModal open={nudging} kind={KIND_FOR[tab]} people={people} onClose={() => setNudging(false)} onSent={() => { setSelected(new Set()); reload() }} />
    </div>
  )
}
