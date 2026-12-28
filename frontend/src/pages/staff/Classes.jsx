import { useState } from 'react'
import toast from 'react-hot-toast'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Pencil, Plus, Users } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, parseDate, shortDate, WEEKDAYS } from '../../lib/format'
import { useBranch, useCan } from '../../store/session'
import { Avatar, Badge, Button, Empty, Field, Input, Modal, PageHeader, Select, Textarea, Toggle } from '../../components/ui'
import { Stars } from '../../components/Stars'

const COLORS = ['#F97316', '#22C55E', '#A855F7', '#06B6D4', '#EAB308', '#EF4444', '#3B82F6', '#EC4899']

function addDays(iso, n) {
  const d = parseDate(iso)
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA')
}

function ClassForm({ klass, onClose, onSaved }) {
  const { branch: currentBranch, branches } = useBranch()
  const { data: staff } = useApi('/gym/members/', { team: 1, page_size: 100 })
  const [form, setForm] = useState(
    klass
      ? { ...klass, trainer_id: klass.trainer?.id || '', start_time: klass.start_time.slice(0, 5), branch_id: klass.branch_id || '' }
      : { name: '', description: '', weekday: 0, start_time: '18:00', duration_minutes: 60, capacity: 20, room: '', color: COLORS[0], trainer_id: '', is_active: true, branch_id: currentBranch?.id || '' },
  )
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = async () => {
    setSaving(true)
    try {
      const body = { ...form, trainer_id: form.trainer_id || null, branch_id: form.branch_id || null }
      if (klass) await api.patch(`/classes/${klass.id}/`, body)
      else await api.post('/classes/', body)
      toast.success('Clase guardada')
      onSaved()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={klass ? 'Editar clase' : 'Nueva clase'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="Nombre"><Input value={form.name} onChange={set('name')} placeholder="Ej. Calistenia inicial" /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Día"><Select value={form.weekday} onChange={set('weekday')}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select></Field>
          <Field label="Hora"><Input type="time" value={form.start_time} onChange={set('start_time')} /></Field>
          <Field label="Duración (min)"><Input type="number" min="15" value={form.duration_minutes} onChange={set('duration_minutes')} /></Field>
          <Field label="Cupos"><Input type="number" min="1" value={form.capacity} onChange={set('capacity')} /></Field>
          <Field label="Sala"><Input value={form.room} onChange={set('room')} /></Field>
          {branches.length > 1 && (
            <Field label="Sede">
              <Select value={form.branch_id} onChange={set('branch_id')}>
                <option value="">Todas las sedes</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Entrenador">
            <Select value={form.trainer_id} onChange={set('trainer_id')}>
              <option value="">Sin asignar</option>
              {(staff?.results || []).map((s) => <option key={s.id} value={s.id}>{s.user.full_name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Descripción"><Textarea rows={2} value={form.description} onChange={set('description')} /></Field>
        <div className="flex gap-2">
          {COLORS.map((c) => <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-ink-900 ${form.color === c ? 'ring-2 ring-white' : ''}`} style={{ background: c }} aria-label={c} />)}
        </div>
        <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Clase activa" />
      </div>
    </Modal>
  )
}

function Roster({ item, onClose, onEdit, canEdit }) {
  const { data, reload } = useApi('/bookings/', { gym_class: item.id, date: item.date, page_size: 100 })
  const attend = async (id) => {
    try {
      await api.post(`/bookings/${id}/attend/`)
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const list = (data?.results || []).filter((b) => b.status !== 'cancelled')
  const { data: waiting } = useApi('/waitlist/', { gym_class: item.id, date: item.date })
  return (
    <Modal open onClose={onClose} title={item.name} subtitle={`${WEEKDAYS[item.weekday]} ${shortDate(item.date)} · ${item.start_time.slice(0, 5)} · ${list.length}/${item.capacity} reservas${waiting?.length ? ` · ${waiting.length} en espera` : ''}`}
      footer={canEdit && <Button variant="secondary" icon={Pencil} onClick={onEdit}>Editar clase</Button>}>
      {list.length ? (
        <ul className="divide-y divide-ink-800">
          {list.map((b) => (
            <li key={b.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={b.member.name} initials={b.member.initials} size="sm" />
              <span className="flex-1 text-sm text-white">{b.member.name}</span>
              {b.status === 'attended' ? <Badge tone="green">Asistió</Badge> : <Button size="sm" variant="secondary" onClick={() => attend(b.id)}>Marcar asistencia</Button>}
            </li>
          ))}
        </ul>
      ) : <Empty icon={Users} title="Nadie ha reservado todavía" />}
      {waiting?.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold text-ink-300">Lista de espera ({waiting.length})</p>
          <ol className="space-y-1.5">
            {waiting.map((w) => (
              <li key={w.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-3 py-2 text-sm">
                <span className="num w-5 text-ink-500">{w.position}</span>
                <span className="flex-1 text-white">{w.member.name}</span>
                <span className="text-xs text-ink-500">Entra solo si alguien cancela</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Modal>
  )
}

export default function Classes() {
  const can = useCan()
  const isManager = can('classes.manage')
  const { branch } = useBranch()
  const [start, setStart] = useState(null)
  const { data, reload } = useApi('/classes/week/', start ? { start } : undefined)
  const [editing, setEditing] = useState(null)
  const [roster, setRoster] = useState(null)
  const today = new Date().toLocaleDateString('en-CA')

  return (
    <div>
      <PageHeader title="Clases" subtitle="Horario semanal con cupos y reservas de los socios."
        actions={isManager && <Button icon={Plus} onClick={() => setEditing({})}>Nueva clase</Button>} />
      <div className="mb-4 flex items-center gap-2">
        <Button size="sm" variant="secondary" icon={ChevronLeft} onClick={() => setStart(addDays(data.start, -7))} disabled={!data} aria-label="Semana anterior" />
        <Button size="sm" variant="secondary" onClick={() => setStart(null)}>Esta semana</Button>
        <Button size="sm" variant="secondary" icon={ChevronRight} onClick={() => setStart(addDays(data.start, 7))} disabled={!data} aria-label="Semana siguiente" />
        {data && <span className="ml-2 text-sm text-ink-400">{shortDate(data.start)} – {shortDate(addDays(data.start, 6))}</span>}
      </div>
      {data && data.days.every((d) => !d.classes.length) ? (
        <Empty icon={CalendarDays} title="Aún no hay clases" text="Crea tu horario semanal y tus socios podrán reservar desde su celular." action={isManager && <Button icon={Plus} onClick={() => setEditing({})}>Nueva clase</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
          {(data?.days || []).map((d) => (
            <div key={d.date} className={cx('card min-h-[200px] p-3', d.date === today && 'border-brand/50')}>
              <div className="mb-3 flex items-baseline justify-between">
                <p className="font-semibold text-white">{WEEKDAYS[d.weekday]}</p>
                <p className={cx('text-xs', d.date === today ? 'font-semibold text-brand' : 'text-ink-500')}>{d.date === today ? 'Hoy' : shortDate(d.date)}</p>
              </div>
              <div className="space-y-2">
                {d.classes.map((c) => (
                  <button key={c.id} onClick={() => setRoster(c)} className="w-full rounded-xl bg-white/[0.035] p-2.5 text-left ring-1 ring-white/[0.05] transition hover:bg-white/[0.06]" style={{ borderLeft: `3px solid ${c.color}` }}>
                    <p className="text-sm font-semibold text-white">{c.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-400"><Clock className="h-3 w-3" />{c.start_time.slice(0, 5)} · {c.duration_minutes} min</p>
                    {(c.room || (c.branch_name && !branch)) && <p className="flex items-center gap-1 truncate text-xs text-ink-500"><MapPin className="h-3 w-3 shrink-0" />{[c.branch_name && !branch ? c.branch_name : null, c.room].filter(Boolean).join(' · ')}</p>}
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="truncate text-ink-400">{c.trainer?.name || '—'}</span>
                      {c.rating?.avg && <Stars value={c.rating.avg} className="ml-auto" />}
                      <span className={cx('font-semibold', c.booked >= c.capacity ? 'text-red-300' : 'text-white')}>{c.booked}/{c.capacity}{c.waiting ? <span className="text-amber-300"> +{c.waiting}</span> : null}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {roster && <Roster item={roster} canEdit={isManager} onClose={() => setRoster(null)} onEdit={() => { setEditing(roster); setRoster(null) }} />}
      {editing && <ClassForm klass={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  )
}
