import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Clock, Pencil, Play, Repeat, Timer, Trash2, UserPlus } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { GOALS, LEVELS, WEEKDAYS, cx } from '../../lib/format'
import { useRole } from '../../store/session'
import { Avatar, Badge, Button, Card, ConfirmModal, Empty, Field, Input, Modal, PageLoader, SearchBox, Textarea } from '../../components/ui'
import ExerciseFigure from '../../components/ExerciseFigure'

function AssignModal({ routine, onClose }) {
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState([])
  const [notes, setNotes] = useState('')
  const [startDate, setStartDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [saving, setSaving] = useState(false)
  const { data } = useApi('/gym/members/', { search, status: 'current', page_size: 30 })
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const submit = async () => {
    setSaving(true)
    try {
      await api.post(`/routines/${routine.id}/assign/`, { member_ids: picked, notes, start_date: startDate })
      toast.success(`Rutina asignada a ${picked.length} socio${picked.length > 1 ? 's' : ''}`)
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Asignar rutina" subtitle={routine.name} size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving} disabled={!picked.length}>Asignar a {picked.length || ''}</Button></>}>
      <SearchBox value={search} onChange={setSearch} placeholder="Buscar socio con membresía vigente" />
      <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
        {(data?.results || []).map((m) => (
          <li key={m.id}>
            <button onClick={() => toggle(m.id)} className={cx('flex w-full items-center gap-3 rounded-xl p-2 text-left', picked.includes(m.id) ? 'bg-brand/15' : 'hover:bg-ink-850')}>
              <Avatar name={m.user.full_name} initials={m.user.initials} size="sm" />
              <span className="flex-1 text-sm text-white">{m.user.full_name}</span>
              <span className={cx('h-5 w-5 rounded-md border', picked.includes(m.id) ? 'border-brand bg-brand' : 'border-ink-600')} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr]">
        <Field label="Empieza"><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field>
        <Field label="Mensaje para el socio"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. Sube el peso cuando completes todas las series." /></Field>
      </div>
    </Modal>
  )
}

export default function RoutineView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isStaff } = useRole()
  const { data: r, loading } = useApi(`/routines/${id}/`)
  const [assigning, setAssigning] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [starting, setStarting] = useState(null)

  if (loading && !r) return <PageLoader />
  if (!r) return <Empty title="Rutina no encontrada" />

  const start = async (dayId) => {
    setStarting(dayId)
    try {
      const { data } = await api.post('/workouts/start/', { routine_day: dayId })
      navigate(`/entrenar/${data.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setStarting(null)
    }
  }
  const remove = async () => {
    await api.delete(`/routines/${id}/`)
    toast.success('Rutina eliminada')
    navigate(isStaff ? '/rutinas' : '/mis-rutinas')
  }

  return (
    <div className="space-y-6">
      <Link to={isStaff ? '/rutinas' : '/mis-rutinas'} className="inline-flex items-center gap-1 text-sm text-ink-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Rutinas</Link>
      <Card className="relative overflow-hidden">
        <div className="glow-brand absolute inset-0" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap gap-2"><Badge tone="brand">{GOALS[r.goal]}</Badge><Badge>{LEVELS[r.level]}</Badge><Badge>{r.weeks} semanas</Badge></div>
            <h1 className="mt-3 font-display text-3xl font-semibold text-white">{r.name}</h1>
            {r.description && <p className="mt-2 max-w-2xl text-ink-300">{r.description}</p>}
            <p className="mt-2 text-sm text-ink-500">Creada por {r.created_by_name || 'el equipo'}</p>
          </div>
          {isStaff && (
            <div className="flex flex-wrap gap-2">
              <Button icon={UserPlus} onClick={() => setAssigning(true)}>Asignar a socios</Button>
              <Link to={`/rutinas/${id}/editar`}><Button variant="secondary" icon={Pencil}>Editar</Button></Link>
              <Button variant="ghost" icon={Trash2} onClick={() => setRemoving(true)} aria-label="Eliminar" />
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        {r.days.map((day) => (
          <Card key={day.id}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">{day.weekday !== null ? WEEKDAYS[day.weekday] : 'Sin día fijo'}</p>
                <h2 className="font-display text-xl font-semibold text-white">{day.name}</h2>
              </div>
              {!isStaff && <Button size="sm" icon={Play} loading={starting === day.id} onClick={() => start(day.id)}>Entrenar</Button>}
            </div>
            <ul className="space-y-2">
              {day.exercises.map((it, i) => (
                <li key={it.id} className="flex items-center gap-3 rounded-xl border border-ink-800 bg-ink-850 p-2.5">
                  <span className="w-5 text-center text-xs font-semibold text-ink-500">{i + 1}</span>
                  <span className="h-14 w-16 shrink-0 rounded-lg bg-ink-900"><ExerciseFigure pattern={it.exercise.pattern} equipment={it.exercise.equipment} className="h-full w-full" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-white">{it.exercise.name}</span>
                    <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-400">
                      <span className="flex items-center gap-1"><Repeat className="h-3 w-3" />{it.sets} × {it.reps_min === it.reps_max ? it.reps_min : `${it.reps_min}-${it.reps_max}`}{it.exercise.is_timed ? ' s' : ''}</span>
                      <span className="flex items-center gap-1"><Timer className="h-3 w-3" />{it.rest_seconds}s descanso</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {day.notes && <p className="mt-3 flex items-start gap-2 text-sm text-ink-400"><Clock className="mt-0.5 h-4 w-4" />{day.notes}</p>}
          </Card>
        ))}
      </div>
      {assigning && <AssignModal routine={r} onClose={() => setAssigning(false)} />}
      <ConfirmModal open={removing} onClose={() => setRemoving(false)} onConfirm={remove} danger confirmLabel="Eliminar" title="¿Eliminar esta rutina?" text="Se quitará también de los socios que la tengan asignada. Sus entrenos registrados se conservan." />
    </div>
  )
}
