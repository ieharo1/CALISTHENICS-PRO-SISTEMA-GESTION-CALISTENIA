import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  CalendarClock, Check, Dumbbell, Link2, MessageCircle, Pencil, Phone, Plus, Target, UserCheck, UserPlus, UserX, Users,
} from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { cx, shortDate, timeAgo, WEEKDAYS } from '../../lib/format'
import { useBranch, useMembership } from '../../store/session'
import {
  Avatar, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, SearchBox, Select, Skeleton, Tabs, Textarea,
} from '../../components/ui'

export const SOURCES = {
  walk_in: 'Llegó al gimnasio', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok',
  referral: 'Referido por un socio', web: 'Formulario web', whatsapp: 'WhatsApp', other: 'Otro',
}
const STAGES = [
  { value: 'new', label: 'Nuevos', tone: 'blue' },
  { value: 'contacted', label: 'Contactados', tone: 'purple' },
  { value: 'trial', label: 'Prueba agendada', tone: 'amber' },
  { value: 'trial_done', label: 'Vinieron a la prueba', tone: 'green' },
]
const ACTIVITY = { call: 'Llamada', whatsapp: 'WhatsApp', email: 'Correo', visit: 'Visita', note: 'Nota', status: 'Cambio de estado' }
const todayIso = () => new Date().toLocaleDateString('en-CA')

function Kpi({ label, value, hint }) {
  return (
    <Card className="p-5 sm:p-6" pad={false}>
      <p className="text-[13px] font-medium text-ink-400">{label}</p>
      <p className="kpi mt-3 text-[34px]">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </Card>
  )
}

function LeadForm({ open, onClose, lead, onSaved }) {
  const { branches, branch } = useBranch()
  const { data: plans } = useApi(open ? '/plans/' : null, { page_size: 50 })
  const { data: team } = useApi(open ? '/gym/members/' : null, { team: 1, page_size: 100 })
  const blank = { first_name: '', last_name: '', phone: '', email: '', source: 'walk_in', goal: '', interest_id: '', branch_id: branch?.id || '', assigned_to_id: '', next_follow_up: todayIso(), notes: '' }
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(lead ? { ...blank, ...lead, interest_id: lead.interest_id ?? '', branch_id: lead.branch_id ?? '', assigned_to_id: lead.assigned_to_id ?? '', next_follow_up: lead.next_follow_up ?? '' } : blank)
  }, [open, lead])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true); setErrors({})
    const body = { ...form }
    ;['interest_id', 'branch_id', 'assigned_to_id', 'next_follow_up'].forEach((k) => { if (body[k] === '') body[k] = null })
    try {
      const { data } = lead ? await api.patch(`/leads/${lead.id}/`, body) : await api.post('/leads/', body)
      toast.success(lead ? 'Prospecto actualizado' : `${data.first_name} quedó registrado`)
      onSaved(data); onClose()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const staff = (team?.results || [])
  return (
    <Modal open={open} onClose={onClose} size="lg" title={lead ? 'Editar prospecto' : 'Nuevo prospecto'} subtitle="Alguien interesado en entrenar con ustedes"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button icon={Check} loading={saving} onClick={save}>{lead ? 'Guardar cambios' : 'Registrar'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" error={errors.first_name?.[0]}><Input value={form.first_name} onChange={set('first_name')} autoFocus /></Field>
        <Field label="Apellido"><Input value={form.last_name} onChange={set('last_name')} /></Field>
        <Field label="Teléfono o WhatsApp" error={errors.phone?.[0]}><Input value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="099 123 4567" /></Field>
        <Field label="Correo" error={errors.email?.[0]}><Input type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="¿Cómo nos conoció?"><Select value={form.source} onChange={set('source')}>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Plan que le interesa"><Select value={form.interest_id} onChange={set('interest_id')}><option value="">Todavía no sabe</option>{(plans?.results || plans || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Objetivo" className="sm:col-span-2"><Input value={form.goal} onChange={set('goal')} placeholder="Ej. bajar de peso, aprender dominadas" /></Field>
        {branches.length > 1 && <Field label="Sede"><Select value={form.branch_id} onChange={set('branch_id')}><option value="">Sin sede</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
        <Field label="Lo atiende"><Select value={form.assigned_to_id} onChange={set('assigned_to_id')}><option value="">Yo</option>{staff.map((m) => <option key={m.id} value={m.id}>{m.user.full_name} · {m.role_display}</option>)}</Select></Field>
        <Field label="Próximo seguimiento"><Input type="date" value={form.next_follow_up} onChange={set('next_follow_up')} /></Field>
        <Field label="Notas" className="sm:col-span-2"><Textarea rows={2} value={form.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  )
}

function TrialModal({ lead, onClose, onSaved }) {
  const { data: classes } = useApi(lead ? '/classes/' : null)
  const [form, setForm] = useState({ trial_class_id: '', trial_date: '' })
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (lead) setForm({ trial_class_id: lead.trial_class_id ?? '', trial_date: lead.trial_date ?? '' }) }, [lead])
  const klass = (classes || []).find((c) => String(c.id) === String(form.trial_class_id))
  const nextDates = klass ? Array.from({ length: 4 }, (_, i) => {
    const d = new Date(); const diff = (klass.weekday - ((d.getDay() + 6) % 7) + 7) % 7
    d.setDate(d.getDate() + diff + i * 7); return d.toLocaleDateString('en-CA')
  }) : []
  const save = async () => {
    setSaving(true)
    try {
      const { data } = await api.patch(`/leads/${lead.id}/`, { ...form, status: 'trial', next_follow_up: form.trial_date })
      toast.success(`Prueba agendada: ${data.trial_class_name}, ${shortDate(data.trial_date)}`)
      onSaved(data); onClose()
    } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open={!!lead} onClose={onClose} title="Agendar clase de prueba" subtitle={lead?.full_name}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button icon={CalendarClock} loading={saving} disabled={!form.trial_class_id || !form.trial_date} onClick={save}>Agendar</Button></>}>
      <div className="space-y-4">
        <Field label="Clase">
          <Select value={form.trial_class_id} onChange={(e) => setForm({ trial_class_id: e.target.value, trial_date: '' })}>
            <option value="">Elige una clase</option>
            {(classes || []).filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name} · {WEEKDAYS[c.weekday]} {c.start_time.slice(0, 5)}{c.branch_name ? ` · ${c.branch_name}` : ''}</option>)}
          </Select>
        </Field>
        {klass && (
          <Field label="Día">
            <div className="flex flex-wrap gap-2">
              {nextDates.map((d) => (
                <button key={d} onClick={() => setForm({ ...form, trial_date: d })}
                  className={cx('rounded-xl px-3.5 py-2 text-sm font-semibold ring-1 transition', form.trial_date === d ? 'bg-brand text-ink-950 ring-brand' : 'text-ink-300 ring-white/10 hover:text-white')}>
                  {WEEKDAYS[klass.weekday]} {shortDate(d)}
                </button>
              ))}
            </div>
          </Field>
        )}
      </div>
    </Modal>
  )
}

function LostModal({ lead, onClose, onSaved }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const reasons = ['Precio', 'Horarios no le sirven', 'Le queda lejos', 'Se fue a otro gimnasio', 'No contestó']
  useEffect(() => setReason(''), [lead])
  const save = async () => {
    setSaving(true)
    try {
      const { data } = await api.patch(`/leads/${lead.id}/`, { status: 'lost', lost_reason: reason })
      toast.success('Marcado como perdido'); onSaved(data); onClose()
    } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open={!!lead} onClose={onClose} size="sm" title="Marcar como perdido" subtitle={lead?.full_name}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="danger" loading={saving} disabled={!reason.trim()} onClick={save}>Marcar perdido</Button></>}>
      <div className="mb-3 flex flex-wrap gap-2">{reasons.map((r) => <button key={r} onClick={() => setReason(r)} className={cx('rounded-full px-3 py-1 text-xs font-semibold ring-1', reason === r ? 'bg-white text-ink-950 ring-white' : 'text-ink-300 ring-white/10')}>{r}</button>)}</div>
      <Field label="¿Por qué?"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Modal>
  )
}

function LeadDetail({ lead, onClose, onChange, onEdit, onTrial, onLost }) {
  const navigate = useNavigate()
  const { data: activities, reload } = useApi(lead ? `/leads/${lead.id}/activities/` : null)
  const [note, setNote] = useState({ kind: 'whatsapp', text: '', next_follow_up: '' })
  const [busy, setBusy] = useState(null)
  useEffect(() => setNote({ kind: 'whatsapp', text: '', next_follow_up: '' }), [lead?.id])
  if (!lead) return null
  const log = async () => {
    setBusy('log')
    try {
      const { data } = await api.post(`/leads/${lead.id}/activity/`, { ...note, next_follow_up: note.next_follow_up || undefined })
      toast.success('Seguimiento anotado'); setNote({ ...note, text: '', next_follow_up: '' }); reload(); onChange(data)
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }
  const move = async (status) => {
    setBusy(status)
    try { const { data } = await api.patch(`/leads/${lead.id}/`, { status }); onChange(data); reload() } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }
  const convert = async () => {
    setBusy('convert')
    try {
      const { data } = await api.post(`/leads/${lead.id}/convert/`)
      toast.success(`${lead.first_name} ya es socio. Ahora véndele su membresía.`)
      onChange(data.lead); navigate(`/socios/${data.member_id}`)
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }
  const wa = lead.phone ? `https://wa.me/${lead.phone.replace(/\D/g, '').replace(/^0/, '593')}` : null
  const open = !['won', 'lost'].includes(lead.status)
  return (
    <Modal open onClose={onClose} size="lg" title={lead.full_name} subtitle={`${lead.source_display} · registrado ${timeAgo(lead.created_at)}`}
      footer={open ? <>
        <Button variant="ghost" icon={UserX} onClick={() => onLost(lead)}>Perdido</Button>
        {lead.status === 'trial' && <Button variant="secondary" icon={Check} loading={busy === 'trial_done'} onClick={() => move('trial_done')}>Vino a la prueba</Button>}
        {['new', 'contacted'].includes(lead.status) && <Button variant="secondary" icon={CalendarClock} onClick={() => onTrial(lead)}>Agendar prueba</Button>}
        <Button icon={UserCheck} loading={busy === 'convert'} onClick={convert}>Inscribir</Button>
      </> : lead.member_id ? <Button variant="secondary" onClick={() => navigate(`/socios/${lead.member_id}`)}>Ver ficha de socio</Button> : null}>
      <div className="grid gap-5 sm:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge tone={STAGES.find((s) => s.value === lead.status)?.tone || (lead.status === 'won' ? 'green' : 'red')}>{lead.status_display}</Badge>
            {lead.overdue && <Badge tone="red">Seguimiento atrasado</Badge>}
          </div>
          {lead.phone && <p className="flex items-center gap-2 text-ink-300"><Phone className="h-4 w-4 text-ink-500" />{lead.phone}{wa && <a href={wa} target="_blank" rel="noreferrer" className="ml-1 font-semibold text-green-400 hover:text-green-300">WhatsApp</a>}</p>}
          {lead.email && <p className="text-ink-300">{lead.email}</p>}
          {lead.goal && <p className="flex items-start gap-2 text-ink-300"><Target className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />{lead.goal}</p>}
          {lead.interest_name && <p className="text-ink-400">Le interesa: <span className="text-white">{lead.interest_name}</span></p>}
          {lead.trial_class_name && <p className="flex items-center gap-2 text-ink-300"><Dumbbell className="h-4 w-4 text-ink-500" />Prueba: {lead.trial_class_name}, {shortDate(lead.trial_date)}</p>}
          {lead.next_follow_up && open && <p className={cx('flex items-center gap-2', lead.overdue ? 'text-red-300' : 'text-ink-300')}><CalendarClock className="h-4 w-4" />Seguimiento: {shortDate(lead.next_follow_up)}</p>}
          {lead.referred_by_name && <p className="text-ink-400">Lo refirió {lead.referred_by_name}</p>}
          {lead.assigned_to_name && <p className="text-ink-400">Lo atiende {lead.assigned_to_name}</p>}
          {lead.lost_reason && lead.status === 'lost' && <p className="text-red-300">Motivo: {lead.lost_reason}</p>}
          {lead.notes && <p className="whitespace-pre-line rounded-xl bg-white/[0.03] p-3 text-ink-300">{lead.notes}</p>}
          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => onEdit(lead)}>Editar datos</Button>
        </div>
        <div>
          {open && (
            <div className="mb-4 space-y-2 rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.05]">
              <div className="flex gap-2">
                <Select className="w-36" value={note.kind} onChange={(e) => setNote({ ...note, kind: e.target.value })}>{['whatsapp', 'call', 'email', 'visit', 'note'].map((k) => <option key={k} value={k}>{ACTIVITY[k]}</option>)}</Select>
                <label className="flex flex-1 items-center gap-2 text-xs text-ink-500"><span className="shrink-0">Volver a escribir</span><Input type="date" aria-label="Próximo seguimiento" value={note.next_follow_up} onChange={(e) => setNote({ ...note, next_follow_up: e.target.value })} /></label>
              </div>
              <Textarea rows={2} placeholder="¿Qué te dijo?" value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
              <div className="flex justify-end"><Button size="sm" icon={MessageCircle} loading={busy === 'log'} disabled={!note.text.trim()} onClick={log}>Anotar</Button></div>
            </div>
          )}
          <ol className="space-y-3">
            {(activities || []).map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', a.kind === 'status' ? 'bg-brand' : 'bg-ink-500')} />
                <div>
                  <p className="text-ink-200">{a.kind !== 'status' && <span className="font-semibold text-white">{ACTIVITY[a.kind]}: </span>}{a.text}</p>
                  <p className="text-xs text-ink-500">{timeAgo(a.created_at)}{a.by ? ` · ${a.by}` : ''}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Modal>
  )
}

function LeadCard({ lead, onOpen }) {
  return (
    <button onClick={() => onOpen(lead)} className="w-full rounded-2xl bg-white/[0.04] p-3.5 text-left ring-1 ring-white/[0.06] transition hover:bg-white/[0.07]">
      <div className="flex items-center gap-2.5">
        <Avatar name={lead.full_name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{lead.full_name}</p>
          <p className="truncate text-xs text-ink-500">{lead.source_display}</p>
        </div>
      </div>
      {lead.goal && <p className="mt-2 line-clamp-2 text-xs text-ink-400">{lead.goal}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
        {lead.status === 'trial' && lead.trial_date && <Badge tone="amber">{shortDate(lead.trial_date)} · {lead.trial_class_name?.split(' · ')[0]}</Badge>}
        {lead.next_follow_up && <span className={cx('flex items-center gap-1', lead.overdue ? 'font-semibold text-red-300' : 'text-ink-500')}><CalendarClock className="h-3 w-3" />{lead.overdue ? 'Atrasado' : 'Seguir'} {shortDate(lead.next_follow_up)}</span>}
      </div>
    </button>
  )
}

export default function Leads() {
  const me = useMembership()
  const [tab, setTab] = useState('board')
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const { data: summary, reload: reloadSummary } = useApi('/leads/summary/')
  const params = tab === 'board' ? { open: 1, page_size: 200, search: q || undefined } : { status: tab, page_size: 100, search: q || undefined }
  const { data, loading, reload } = useApi('/leads/', params)
  const [editing, setEditing] = useState(null)
  const [detail, setDetail] = useState(null)
  const [trial, setTrial] = useState(null)
  const [lost, setLost] = useState(null)
  const leads = data?.results || []
  const refresh = (updated) => { if (updated && detail?.id === updated.id) setDetail(updated); reload(); reloadSummary() }
  const publicUrl = me?.gym?.slug ? `${window.location.origin}/prueba/${me.gym.slug}` : null
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(publicUrl); toast.success('Enlace copiado. Ponlo en tu Instagram o WhatsApp.') } catch { toast(publicUrl) }
  }
  const counts = Object.fromEntries((summary?.pipeline || []).map((p) => [p.status, p.count]))
  return (
    <div>
      <PageHeader title="Prospectos" subtitle="De interesado a socio: clase de prueba, seguimiento e inscripción."
        actions={<>
          {publicUrl && <Button variant="secondary" icon={Link2} onClick={copyLink}>Enlace de clase gratis</Button>}
          <Button icon={UserPlus} onClick={() => setEditing({})}>Nuevo prospecto</Button>
        </>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary ? <>
          <Kpi label="Nuevos en 30 días" value={summary.new_30d} />
          <Kpi label="Se inscribieron" value={summary.won_30d} hint="en los últimos 30 días" />
          <Kpi label="Conversión" value={summary.conversion === null ? '—' : `${summary.conversion}%`} hint="de los que ya decidieron" />
          <Kpi label="Por seguir hoy" value={summary.due_today} hint={`${summary.trials_upcoming} pruebas agendadas`} />
        </> : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32" />)}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'board', label: 'Embudo' }, { value: 'won', label: 'Inscritos', count: counts.won }, { value: 'lost', label: 'Perdidos', count: counts.lost }]} />
        <SearchBox className="w-full sm:w-64" value={search} onChange={setSearch} placeholder="Buscar por nombre o teléfono" />
      </div>
      {tab === 'board' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STAGES.map((stage) => {
            const items = leads.filter((l) => l.status === stage.value)
            return (
              <div key={stage.value} className="rounded-card bg-ink-900/60 p-3 ring-1 ring-white/[0.05]">
                <div className="mb-3 flex items-center justify-between px-1">
                  <p className="text-sm font-semibold text-white">{stage.label}</p>
                  <Badge tone={stage.tone}>{items.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {loading && !data ? <Skeleton className="h-24" /> : items.length ? items.map((l) => <LeadCard key={l.id} lead={l} onOpen={setDetail} />)
                    : <p className="px-1 py-6 text-center text-xs text-ink-500">Nadie aquí</p>}
                </div>
                {stage.value === 'new' && <button onClick={() => setEditing({})} className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-ink-400 hover:bg-white/[0.04] hover:text-white"><Plus className="h-3.5 w-3.5" />Agregar</button>}
              </div>
            )
          })}
        </div>
      ) : leads.length ? (
        <Card pad={false}>
          <ul className="divide-y divide-white/[0.05]">
            {leads.map((l) => (
              <li key={l.id}>
                <button onClick={() => setDetail(l)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-white/[0.03]">
                  <Avatar name={l.full_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{l.full_name}</p>
                    <p className="truncate text-xs text-ink-500">{l.source_display}{l.status === 'lost' && l.lost_reason ? ` · ${l.lost_reason}` : ''}</p>
                  </div>
                  <span className="text-xs text-ink-500">{timeAgo(l.won_at || l.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty icon={Users} title={tab === 'won' ? 'Todavía nadie se inscribió desde aquí' : 'No hay prospectos perdidos'} />}
      {summary?.by_source?.length > 0 && tab === 'board' && (
        <Card className="mt-6">
          <p className="mb-3 text-sm font-semibold text-white">De dónde llegan (30 días)</p>
          <div className="space-y-2">
            {summary.by_source.map((s) => (
              <div key={s.source} className="flex items-center gap-3 text-sm">
                <span className="w-44 shrink-0 truncate text-ink-300">{s.source}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-brand" style={{ width: `${(100 * s.total) / Math.max(...summary.by_source.map((x) => x.total))}%` }} /></div>
                <span className="num w-24 shrink-0 text-right text-ink-400">{s.total} · {s.won} inscritos</span>
              </div>
            ))}
          </div>
        </Card>
      )}
      <LeadForm open={!!editing} lead={editing?.id ? editing : null} onClose={() => setEditing(null)} onSaved={(l) => { refresh(l); if (!editing?.id) setDetail(l) }} />
      <LeadDetail lead={detail} onClose={() => setDetail(null)} onChange={refresh} onEdit={(l) => setEditing(l)} onTrial={setTrial} onLost={setLost} />
      <TrialModal lead={trial} onClose={() => setTrial(null)} onSaved={refresh} />
      <LostModal lead={lost} onClose={() => setLost(null)} onSaved={(l) => { refresh(l); setDetail(null) }} />
    </div>
  )
}
