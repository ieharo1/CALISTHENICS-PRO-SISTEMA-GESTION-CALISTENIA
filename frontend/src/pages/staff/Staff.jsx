import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Clock, LogIn, LogOut, Pencil, Plus, Trash2, UserPlus, Users } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, date, money, time, WEEKDAYS } from '../../lib/format'
import { useBranch, useCan } from '../../store/session'
import {
  Avatar, Badge, Button, Card, ConfirmModal, Empty, Field, IconButton, Input, Modal, PageHeader, Pagination, Select, Skeleton,
  Tabs, Textarea, Toggle,
} from '../../components/ui'

const POSITIONS = { manager: 'Administración', reception: 'Recepción', trainer: 'Entrenador', nutrition: 'Nutrición', cleaning: 'Limpieza', maintenance: 'Mantenimiento', sales: 'Ventas' }
const CONTRACTS = { full: 'Tiempo completo', part: 'Medio tiempo', hourly: 'Por horas', services: 'Servicios profesionales' }
const COLORS = ['#F97316', '#22C55E', '#3B82F6', '#A855F7', '#EAB308', '#EC4899', '#14B8A6', '#EF4444']
const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const hhmm = (t) => (t || '').slice(0, 5)
const toMin = (t) => { const [h, m] = hhmm(t).split(':').map(Number); return h * 60 + m }

function EmployeeModal({ open, onClose, employee, onSaved }) {
  const { branches } = useBranch()
  const { data: team } = useApi(open ? '/gym/members/' : null, { team: 1, page_size: 100 })
  const blank = { first_name: '', last_name: '', id_number: '', position: 'trainer', contract: 'full', phone: '', email: '', hire_date: '', salary: '', hourly_rate: '', color: COLORS[0], notes: '', is_active: true, branch_id: '', member_id: '' }
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const can = useCan()
  useEffect(() => { if (open) { setForm(employee ? { ...blank, ...employee, branch_id: employee.branch_id ?? '', member_id: employee.member_id ?? '', salary: employee.salary ?? '', hourly_rate: employee.hourly_rate ?? '', hire_date: employee.hire_date ?? '' } : blank); setErrors({}) } }, [open, employee])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true)
    const body = { ...form }
    ;['branch_id', 'member_id', 'salary', 'hourly_rate', 'hire_date'].forEach((k) => { if (body[k] === '') body[k] = null })
    delete body.shifts
    try {
      if (employee) await api.patch(`/staff/employees/${employee.id}/`, body)
      else await api.post('/staff/employees/', body)
      toast.success(employee ? 'Ficha actualizada' : 'Persona agregada al personal')
      onSaved(); onClose()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const accounts = (team?.results || []).filter((m) => m.role !== 'member')
  return (
    <Modal open={open} onClose={onClose} size="lg" title={employee ? `Editar a ${employee.first_name}` : 'Agregar al personal'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>{employee ? 'Guardar cambios' : 'Agregar'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" error={errors.first_name?.[0]}><Input value={form.first_name} onChange={set('first_name')} /></Field>
        <Field label="Apellido" error={errors.last_name?.[0]}><Input value={form.last_name} onChange={set('last_name')} /></Field>
        <Field label="Cargo"><Select value={form.position} onChange={set('position')}>{Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Contrato"><Select value={form.contract} onChange={set('contract')}>{Object.entries(CONTRACTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Cédula" error={errors.id_number?.[0]}><Input value={form.id_number} onChange={set('id_number')} inputMode="numeric" /></Field>
        <Field label="Sede"><Select value={form.branch_id} onChange={set('branch_id')}><option value="">Todas</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Teléfono"><Input value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Correo" error={errors.email?.[0]}><Input type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Fecha de ingreso"><Input type="date" value={form.hire_date} onChange={set('hire_date')} /></Field>
        <Field label="Cuenta en el sistema" hint="Para que marque su entrada desde su cuenta." error={errors.member_id?.[0]}>
          <Select value={form.member_id} onChange={set('member_id')}><option value="">Sin cuenta</option>{accounts.map((m) => <option key={m.id} value={m.id}>{m.user.first_name} {m.user.last_name} · {m.user.email}</option>)}</Select>
        </Field>
        {can('revenue.view') && <>
          <Field label="Sueldo mensual" error={errors.salary?.[0]}><Input type="number" step="0.01" min="0" value={form.salary} onChange={set('salary')} /></Field>
          <Field label="Valor por hora" error={errors.hourly_rate?.[0]}><Input type="number" step="0.01" min="0" value={form.hourly_rate} onChange={set('hourly_rate')} /></Field>
        </>}
        <Field label="Color en el horario" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">{COLORS.map((c) => <button key={c} aria-label={`Color ${c}`} onClick={() => setForm({ ...form, color: c })} className={cx('h-8 w-8 rounded-full ring-offset-2 ring-offset-ink-900', form.color === c && 'ring-2 ring-white')} style={{ background: c }} />)}</div>
        </Field>
        <Field label="Notas" className="sm:col-span-2"><Textarea rows={2} value={form.notes} onChange={set('notes')} /></Field>
        {employee && <div className="sm:col-span-2"><Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Activo" /></div>}
      </div>
    </Modal>
  )
}

function Team({ employees, reload, onEdit }) {
  const can = useCan()
  const [busy, setBusy] = useState(null)
  const clock = async (e) => {
    setBusy(e.id)
    try { const { data } = await api.post(`/staff/employees/${e.id}/clock/`); toast.success(data.message); reload() } catch (err) { toast.error(errorMessage(err)) } finally { setBusy(null) }
  }
  const today = (new Date().getDay() + 6) % 7
  if (!employees.length) return <Empty icon={Users} title="Aún no hay personal" text="Agrega a recepción, entrenadores, limpieza y mantenimiento para armar sus horarios." />
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {employees.map((e) => {
        const todayShifts = e.shifts.filter((s) => s.weekday === today)
        return (
          <Card key={e.id} className="relative overflow-hidden">
            <span className="absolute inset-y-0 left-0 w-1" style={{ background: e.color }} />
            <div className="flex items-start gap-3">
              <Avatar name={e.full_name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{e.full_name}</p>
                <p className="text-sm text-ink-400">{e.position_display} · {e.contract_display}</p>
                <p className="text-xs text-ink-500">{e.branch_name || 'Todas las sedes'}{e.account ? ' · con cuenta' : ''}</p>
              </div>
              {can('staff.manage') && <IconButton icon={Pencil} label="Editar" onClick={() => onEdit(e)} />}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5 text-sm">
              <div>
                <p className="text-xs text-ink-500">Hoy</p>
                <p className="text-ink-200">{todayShifts.length ? todayShifts.map((s) => `${hhmm(s.start_time)} a ${hhmm(s.end_time)}`).join(', ') : 'Libre'}</p>
              </div>
              <div className="text-right"><p className="text-xs text-ink-500">Semana</p><p className="num text-lg text-white">{e.weekly_hours} h</p></div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              {e.on_shift ? <Badge tone="green" dot>En turno desde {time(e.on_shift.since)}</Badge> : <Badge tone="gray">Fuera de turno</Badge>}
              {(can('staff.attendance') || can('staff.manage')) && (
                <Button size="sm" variant={e.on_shift ? 'secondary' : 'primary'} icon={e.on_shift ? LogOut : LogIn} loading={busy === e.id} onClick={() => clock(e)}>
                  {e.on_shift ? 'Marcar salida' : 'Marcar entrada'}
                </Button>
              )}
            </div>
          </Card>
        )
      })}
    </div>
  )
}

function ShiftModal({ open, onClose, shift, employees, onSaved }) {
  const { branches } = useBranch()
  const [form, setForm] = useState({})
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)
  useEffect(() => { if (open) { setForm(shift?.id ? { ...shift, branch_id: shift.branch_id ?? '', start_time: hhmm(shift.start_time), end_time: hhmm(shift.end_time) } : { employee_id: employees[0]?.id, weekday: shift?.weekday ?? 0, start_time: '06:00', end_time: '14:00', branch_id: '' }); setErrors({}) } }, [open, shift])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true)
    const body = { ...form, branch_id: form.branch_id === '' ? null : form.branch_id }
    try {
      if (shift?.id) await api.patch(`/staff/shifts/${shift.id}/`, body)
      else await api.post('/staff/shifts/', body)
      toast.success(shift?.id ? 'Turno actualizado' : 'Turno agregado'); onSaved(); onClose()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const remove = async () => {
    try { await api.delete(`/staff/shifts/${shift.id}/`); toast.success('Turno quitado'); setRemoving(false); onSaved(); onClose() } catch (e) { toast.error(errorMessage(e)) }
  }
  return (
    <Modal open={open} onClose={onClose} title={shift?.id ? 'Editar turno' : 'Nuevo turno'} subtitle="Se repite cada semana."
      footer={<>{shift?.id && <Button variant="danger" icon={Trash2} className="mr-auto" onClick={() => setRemoving(true)}>Quitar</Button>}<Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>Guardar turno</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Persona" className="sm:col-span-2"><Select value={form.employee_id || ''} onChange={set('employee_id')}>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name} · {e.position_display}</option>)}</Select></Field>
        <Field label="Día"><Select value={form.weekday} onChange={set('weekday')}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select></Field>
        <Field label="Sede"><Select value={form.branch_id} onChange={set('branch_id')}><option value="">La de su ficha</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Entrada" error={errors.start_time?.[0]}><Input type="time" value={form.start_time || ''} onChange={set('start_time')} /></Field>
        <Field label="Salida" error={errors.end_time?.[0]}><Input type="time" value={form.end_time || ''} onChange={set('end_time')} /></Field>
      </div>
      <ConfirmModal open={removing} onClose={() => setRemoving(false)} onConfirm={remove} danger title="¿Quitar este turno?" confirmLabel="Quitar turno" />
    </Modal>
  )
}

function Schedule({ employees }) {
  const can = useCan()
  const { data, reload } = useApi('/staff/shifts/')
  const [editing, setEditing] = useState(null)
  const shifts = data || []
  const startH = 5, endH = 23
  const scale = (m) => ((m - startH * 60) / ((endH - startH) * 60)) * 100
  return (
    <Card pad={false} className="overflow-x-auto">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <p className="text-sm text-ink-400">Turnos de cada semana. {can('staff.manage') ? 'Toca un turno para editarlo.' : ''}</p>
        {can('staff.manage') && employees.length > 0 && <Button size="sm" icon={Plus} onClick={() => setEditing({})}>Nuevo turno</Button>}
      </div>
      <div className="min-w-[900px] px-5 pb-5">
        <div className="relative ml-24 h-8 text-[11px] text-ink-500">
          {Array.from({ length: (endH - startH) / 2 + 1 }, (_, i) => startH + i * 2).map((h) => (
            <span key={h} className="absolute top-2 -translate-x-1/2" style={{ left: `${scale(h * 60)}%` }}>{h}:00</span>
          ))}
        </div>
        {WEEKDAYS.map((day, wd) => {
          const list = shifts.filter((s) => s.weekday === wd)
          const lanes = []
          list.forEach((s) => {
            const lane = lanes.findIndex((l) => l.every((o) => toMin(o.end_time) <= toMin(s.start_time) || toMin(o.start_time) >= toMin(s.end_time)))
            if (lane === -1) lanes.push([s]); else lanes[lane].push(s)
          })
          const rows = Math.max(1, lanes.length)
          return (
            <div key={day} className="flex border-t border-white/[0.05]">
              <button disabled={!can('staff.manage')} onClick={() => setEditing({ weekday: wd })} className="w-24 shrink-0 py-3 text-left text-sm font-semibold text-ink-300 enabled:hover:text-white">{day}</button>
              <div className="relative flex-1" style={{ height: rows * 38 + 12 }}>
                {Array.from({ length: (endH - startH) / 2 + 1 }, (_, i) => <span key={i} className="absolute inset-y-0 w-px bg-white/[0.04]" style={{ left: `${scale((startH + i * 2) * 60)}%` }} />)}
                {lanes.map((lane, li) => lane.map((s) => {
                  const end = toMin(s.end_time) > toMin(s.start_time) ? toMin(s.end_time) : endH * 60
                  return (
                    <button key={s.id} onClick={() => can('staff.manage') && setEditing(s)} title={`${s.employee_name} ${hhmm(s.start_time)} a ${hhmm(s.end_time)}`}
                      className="absolute overflow-hidden rounded-lg px-2 text-left text-[11px] font-semibold leading-[30px] text-white transition hover:brightness-110"
                      style={{ top: 6 + li * 38, height: 32, left: `${scale(toMin(s.start_time))}%`, width: `${scale(end) - scale(toMin(s.start_time))}%`, background: `${s.color}cc` }}>
                      <span className="truncate">{s.employee_name.split(' ')[0]} · {hhmm(s.start_time)} a {hhmm(s.end_time)}</span>
                    </button>
                  )
                }))}
              </div>
            </div>
          )
        })}
      </div>
      <ShiftModal open={!!editing} shift={editing} employees={employees} onClose={() => setEditing(null)} onSaved={reload} />
    </Card>
  )
}

function Attendance({ employees }) {
  const can = useCan()
  const [range, setRange] = useState(() => { const t = new Date(); const s = new Date(t); s.setDate(t.getDate() - 6); return [iso(s), iso(t)] })
  const [employee, setEmployee] = useState('')
  const [page, setPage] = useState(1)
  const { data, reload } = useApi('/staff/time-entries/', { from: range[0], to: range[1], employee: employee || undefined, page })
  const [editing, setEditing] = useState(null)
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <Field label="Persona"><Select value={employee} onChange={(e) => { setEmployee(e.target.value); setPage(1) }}><option value="">Todo el personal</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
        <Field label="Desde"><Input type="date" value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} /></Field>
        <Field label="Hasta"><Input type="date" value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} /></Field>
        {can('staff.manage') && <Button variant="secondary" icon={Plus} className="lg:ml-auto" onClick={() => setEditing({})}>Registrar a mano</Button>}
      </div>
      {!data ? <Skeleton className="h-72" /> : data.results.length === 0 ? <Empty icon={Clock} title="Sin marcaciones" text="Las entradas y salidas del personal aparecen aquí." /> : (
        <Card pad={false} className="overflow-hidden">
          <ul className="divide-y divide-white/[0.06]">
            {data.results.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-sm">
                <span className="h-9 w-1 rounded-full" style={{ background: t.color }} />
                <div className="min-w-[160px] flex-1">
                  <p className="font-semibold text-white">{t.employee_name}</p>
                  <p className="text-xs text-ink-500">{date(t.clock_in, { weekday: 'long', day: 'numeric', month: 'short' })} · {t.branch_name || 'Sin sede'} · {t.source_display}</p>
                </div>
                <div className="text-ink-200">{time(t.clock_in)} <span className="text-ink-500">a</span> {t.clock_out ? time(t.clock_out) : <Badge tone="green" dot>en turno</Badge>}</div>
                {t.late_minutes > 0 ? <Badge tone="amber">{t.late_minutes} min tarde</Badge> : <Badge tone="gray">a tiempo</Badge>}
                <span className="num w-16 text-right text-lg text-white">{t.hours} h</span>
                {can('staff.manage') && <IconButton icon={Pencil} label="Corregir" onClick={() => setEditing(t)} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
      <EntryModal open={!!editing} entry={editing} employees={employees} onClose={() => setEditing(null)} onSaved={reload} />
    </div>
  )
}

function EntryModal({ open, onClose, entry, employees, onSaved }) {
  const local = (v) => { if (!v) return ''; const d = new Date(v); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
  const [form, setForm] = useState({})
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (open) { setForm(entry?.id ? { employee_id: entry.employee_id, clock_in: local(entry.clock_in), clock_out: local(entry.clock_out), notes: entry.notes } : { employee_id: employees[0]?.id, clock_in: '', clock_out: '', notes: '' }); setErrors({}) } }, [open, entry])
  const save = async () => {
    setSaving(true)
    const body = { ...form, clock_in: form.clock_in ? new Date(form.clock_in).toISOString() : null, clock_out: form.clock_out ? new Date(form.clock_out).toISOString() : null }
    try {
      if (entry?.id) await api.patch(`/staff/time-entries/${entry.id}/`, body)
      else await api.post('/staff/time-entries/', body)
      toast.success('Marcación guardada'); onSaved(); onClose()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={entry?.id ? 'Corregir marcación' : 'Registrar marcación'} subtitle="Queda en el historial de cambios."
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>Guardar</Button></>}>
      <div className="grid gap-4">
        <Field label="Persona"><Select value={form.employee_id || ''} disabled={!!entry?.id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
        <Field label="Entrada" error={errors.clock_in?.[0]}><Input type="datetime-local" value={form.clock_in || ''} onChange={(e) => setForm({ ...form, clock_in: e.target.value })} /></Field>
        <Field label="Salida" error={errors.clock_out?.[0]}><Input type="datetime-local" value={form.clock_out || ''} onChange={(e) => setForm({ ...form, clock_out: e.target.value })} /></Field>
        <Field label="Nota"><Input value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function Summary() {
  const [range, setRange] = useState(() => { const t = new Date(); return [iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(t)] })
  const { data } = useApi('/staff/employees/summary/', { from: range[0], to: range[1] })
  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <Field label="Desde"><Input type="date" value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} /></Field>
        <Field label="Hasta"><Input type="date" value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} /></Field>
      </div>
      {!data ? <Skeleton className="h-72" /> : (
        <Card pad={false} className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-ink-500"><tr className="border-b border-white/[0.06]">
              <th className="px-5 py-3 font-medium">Persona</th><th className="px-3 py-3 text-right font-medium">Planeadas</th><th className="px-3 py-3 text-right font-medium">Trabajadas</th>
              <th className="px-3 py-3 text-right font-medium">Atrasos</th><th className="px-3 py-3 text-right font-medium">Faltas</th>
              {data.rows.some((r) => 'estimated_pay' in r) && <th className="px-5 py-3 text-right font-medium">A pagar</th>}
            </tr></thead>
            <tbody className="divide-y divide-white/[0.05]">
              {data.rows.map((r) => {
                const pct = r.planned_hours ? Math.min(100, (r.worked_hours / r.planned_hours) * 100) : 0
                return (
                  <tr key={r.employee}>
                    <td className="px-5 py-3"><div className="flex items-center gap-3"><span className="h-8 w-1 rounded-full" style={{ background: r.color }} /><div><p className="font-semibold text-white">{r.name}</p><p className="text-xs text-ink-500">{r.position}</p></div></div></td>
                    <td className="num px-3 py-3 text-right text-lg text-ink-300">{r.planned_hours}</td>
                    <td className="px-3 py-3 text-right"><span className="num text-lg text-white">{r.worked_hours}</span><div className="ml-auto mt-1 h-1 w-20 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div></td>
                    <td className={cx('px-3 py-3 text-right', r.late_count ? 'text-amber-300' : 'text-ink-500')}>{r.late_count ? `${r.late_count} (${r.late_minutes} min)` : '0'}</td>
                    <td className={cx('num px-3 py-3 text-right text-lg', r.absences ? 'text-red-300' : 'text-ink-500')}>{r.absences}</td>
                    {'estimated_pay' in r && <td className="num px-5 py-3 text-right text-lg text-white">{r.estimated_pay != null ? money(r.estimated_pay) : '—'}</td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}
      <p className="text-xs text-ink-500">A pagar: horas trabajadas por el valor por hora, o el sueldo mensual si no tiene valor por hora. Es una referencia, no una nómina.</p>
    </div>
  )
}

export default function Staff() {
  const can = useCan()
  const [tab, setTab] = useState('team')
  const { data, reload } = useApi('/staff/employees/', { page_size: 100 })
  const { data: summary } = useApi(can('staff.manage') ? '/staff/employees/summary/' : null)
  const [editing, setEditing] = useState(null)
  const employees = data?.results || []
  const tabs = useMemo(() => [
    { value: 'team', label: 'Equipo' }, { value: 'schedule', label: 'Horarios' }, { value: 'attendance', label: 'Asistencia' },
    can('staff.manage') && { value: 'summary', label: 'Resumen' },
  ].filter(Boolean), [can])
  return (
    <div className="space-y-6">
      <PageHeader title="Personal" subtitle="Fichas, horarios semanales y marcaciones de entrada y salida."
        actions={<>{can('staff.manage') && <Button icon={UserPlus} onClick={() => setEditing({})}>Agregar persona</Button>}</>} />
      {summary && (
        <section className="card grid grid-cols-3 overflow-hidden">
          {[['En turno ahora', summary.on_shift], ['Con turno hoy', summary.scheduled_today], ['Atrasos hoy', summary.late_today]].map(([l, v], i) => (
            <div key={l} className={cx('p-5 sm:p-6', i < 2 && 'border-r border-white/[0.06]')}><p className="text-[13px] font-medium text-ink-400">{l}</p><p className="kpi mt-3 text-[34px]">{v}</p></div>
          ))}
        </section>
      )}
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {!data ? <Skeleton className="h-80" /> : tab === 'team' ? <Team employees={employees} reload={reload} onEdit={setEditing} />
        : tab === 'schedule' ? <Schedule employees={employees} />
          : tab === 'attendance' ? <Attendance employees={employees} /> : <Summary />}
      <EmployeeModal open={!!editing} employee={editing?.id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />
    </div>
  )
}

