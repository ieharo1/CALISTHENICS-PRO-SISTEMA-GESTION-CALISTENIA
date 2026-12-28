import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Check, ChevronLeft, ChevronRight, Flag, History, Info, Minus, Pause, Play, Plus, Trash2, Trophy, X } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { cx, FEELINGS, hexToRgb, kg, number, seconds, shortDate } from '../../lib/format'
import { useMembership } from '../../store/session'
import { Button, Modal, PageLoader, Textarea } from '../../components/ui'
import ExerciseFigure from '../../components/ExerciseFigure'
import ExercisePicker from '../../components/ExercisePicker'
import RestTimer from '../../components/RestTimer'

function group(sets) {
  const map = new Map()
  sets.forEach((s, index) => {
    const key = `${s.order}-${s.exercise.id}`
    if (!map.has(key)) map.set(key, { key, exercise: s.exercise, order: s.order, items: [] })
    map.get(key).items.push({ ...s, index })
  })
  return [...map.values()].sort((a, b) => a.order - b.order)
}

function Stepper({ value, onChange, step, suffix, min = 0 }) {
  return (
    <div className="flex min-w-0 items-center rounded-xl border border-ink-700 bg-ink-850">
      <button type="button" onClick={() => onChange(Math.max(min, +(Number(value) - step).toFixed(2)))} className="grid h-10 w-7 place-items-center text-ink-400 hover:text-white sm:w-9" aria-label="Menos"><Minus className="h-4 w-4" /></button>
      <input value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" className="w-full min-w-0 bg-transparent text-center font-semibold text-white outline-none" />
      {suffix && <span className="-ml-1 hidden pr-1 text-xs text-ink-500 sm:inline">{suffix}</span>}
      <button type="button" onClick={() => onChange(+(Number(value) + step).toFixed(2))} className="grid h-10 w-7 place-items-center text-ink-400 hover:text-white sm:w-9" aria-label="Más"><Plus className="h-4 w-4" /></button>
    </div>
  )
}

export default function Workout() {
  const { id } = useParams()
  const navigate = useNavigate()
  const membership = useMembership()
  const [session, setSession] = useState(null)
  const [sets, setSets] = useState([])
  const [current, setCurrent] = useState(0)
  const [rest, setRest] = useState(null)
  const [paused, setPaused] = useState(false)
  const [picker, setPicker] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [summary, setSummary] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const saveTimer = useRef(null)

  useEffect(() => {
    document.documentElement.style.setProperty('--brand', hexToRgb(membership?.gym.brand_color))
    api.get(`/workouts/${id}/`).then(({ data }) => {
      if (data.is_finished) {
        setSummary(data)
      }
      setSession(data)
      setSets(data.sets.map((s) => ({ ...s, weight: Number(s.weight) })))
      const groups = group(data.sets)
      const firstOpen = groups.findIndex((g) => g.items.some((s) => !s.done))
      setCurrent(firstOpen > 0 ? firstOpen : 0)
    }).catch(() => navigate('/inicio'))
  }, [id])

  useEffect(() => {
    if (!session?.started_at || summary) return
    const t = setInterval(() => setElapsed((Date.now() - new Date(session.started_at).getTime()) / 1000), 1000)
    return () => clearInterval(t)
  }, [session, summary])

  const groups = useMemo(() => group(sets), [sets])
  const ex = groups[current]
  const doneCount = sets.filter((s) => s.done).length
  const last = ex && session?.last_time?.[String(ex.exercise.id)]

  const persist = (next) => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      api.patch(`/workouts/${id}/`, { sets: next.map(({ exercise, index: _i, ...s }) => ({ ...s, exercise_id: exercise.id })) }).catch(() => toast.error('No se pudo guardar. Revisa tu conexión.'))
    }, 600)
  }
  const update = (next) => {
    setSets(next)
    persist(next)
  }
  const patchSet = (index, patch) => update(sets.map((s, i) => (i === index ? { ...s, ...patch } : s)))

  const toggleDone = (item) => {
    const willBeDone = !item.done
    patchSet(item.index, { done: willBeDone })
    if (willBeDone) {
      const remaining = ex.items.filter((s) => !s.done && s.index !== item.index)
      setRest({ duration: item.rest_seconds || 90, startedAt: Date.now(), next: remaining.length ? null : current + 1 })
    }
  }
  const addSet = () => {
    const lastItem = ex.items[ex.items.length - 1]
    const { index: _i, id: _id, ...copy } = lastItem
    const next = [...sets]
    next.splice(lastItem.index + 1, 0, { ...copy, set_number: lastItem.set_number + 1, done: false })
    update(next)
  }
  const removeSet = (item) => update(sets.filter((_, i) => i !== item.index))
  const addExercise = (exercise) => {
    const order = groups.length ? Math.max(...groups.map((g) => g.order)) + 1 : 0
    const added = [1, 2, 3].map((n) => ({ exercise, order, set_number: n, reps: exercise.is_timed ? 30 : 10, weight: 0, target_reps: '', rest_seconds: 90, done: false }))
    update([...sets, ...added])
    setCurrent(groups.length)
  }

  const finish = async ({ feeling, notes }) => {
    clearTimeout(saveTimer.current)
    try {
      const { data } = await api.post(`/workouts/${id}/finish/`, {
        feeling, notes, sets: sets.map(({ exercise, index: _i, ...s }) => ({ ...s, exercise_id: exercise.id })),
      })
      setSummary(data)
      setFinishing(false)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const discard = async () => {
    if (!window.confirm('¿Descartar este entreno? Se borrarán las series registradas.')) return
    await api.delete(`/workouts/${id}/`)
    navigate('/inicio')
  }

  if (!session) return <PageLoader />
  if (summary) return <Summary session={summary} onClose={() => navigate('/inicio')} />

  return (
    <div className="min-h-screen bg-ink-950 pb-40">
      <header className="sticky top-0 z-20 border-b border-ink-800 bg-ink-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/inicio')} className="rounded-xl p-2 text-ink-400 hover:bg-ink-800 hover:text-white" aria-label="Salir (se guarda)"><X className="h-5 w-5" /></button>
          <div className="flex-1 text-center">
            <p className="font-semibold text-white">{session.title}</p>
            <p className="font-mono text-xs text-ink-400">{seconds(elapsed)} · {doneCount}/{sets.length} series</p>
          </div>
          <Button size="sm" icon={Flag} onClick={() => setFinishing(true)} disabled={!doneCount}>Terminar</Button>
        </div>
        <div className="h-1 bg-ink-800"><div className="h-full bg-brand transition-all" style={{ width: `${sets.length ? (doneCount / sets.length) * 100 : 0}%` }} /></div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4">
        {groups.length > 0 && (
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {groups.map((g, i) => {
              const complete = g.items.every((s) => s.done)
              return (
                <button key={g.key} onClick={() => setCurrent(i)} className={cx('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition', i === current ? 'border-brand bg-brand/15 text-white' : complete ? 'border-emerald-500/40 text-emerald-300' : 'border-ink-700 text-ink-400')}>
                  {complete && <Check className="h-3 w-3" />}{i + 1}. {g.exercise.name}
                </button>
              )
            })}
          </div>
        )}

        {ex ? (
          <>
            <div className={cx('relative overflow-hidden rounded-3xl border border-ink-800 bg-ink-900', paused && 'paused')}>
              <div className="glow-brand absolute inset-0" />
              <ExerciseFigure pattern={ex.exercise.pattern} equipment={ex.exercise.equipment} paused={paused} className="relative mx-auto h-56 w-full max-w-md sm:h-64" title={ex.exercise.name} />
              <div className="absolute bottom-3 left-3 right-3 flex justify-between">
                <span className="rounded-full bg-ink-950/80 px-3 py-1 text-xs text-ink-300">Ejercicio {current + 1} de {groups.length}</span>
                <button onClick={() => setPaused((p) => !p)} className="flex items-center gap-1 rounded-full bg-ink-950/80 px-3 py-1 text-xs text-ink-300 hover:text-white">
                  {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}{paused ? 'Animar' : 'Pausar'}
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">{ex.exercise.name}</h2>
                <p className="text-sm text-ink-400">{ex.exercise.muscle_group_display} · {ex.exercise.equipment_display}</p>
              </div>
            </div>
            {last ? (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-ink-900 px-3 py-2 text-sm text-ink-300">
                <History className="h-4 w-4 text-brand" />
                <span>La última vez ({shortDate(last.date)}): {last.sets.map((s) => `${s.reps}${s.weight ? ` × ${s.weight} kg` : ''}`).join(' · ')}</span>
              </p>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-sm text-ink-500"><Info className="h-4 w-4" />Primera vez con este ejercicio. ¡Anota tu marca!</p>
            )}

            <div className="mt-4 space-y-2">
              <div className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_40px] items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-500 sm:grid-cols-[40px_1fr_1fr_1fr_48px]">
                <span>Serie</span><span className="hidden sm:block">Objetivo</span><span>Peso (kg)</span><span>{ex.exercise.is_timed ? 'Segundos' : 'Reps'}</span><span />
              </div>
              {ex.items.map((s, n) => (
                <div key={s.index} className={cx('grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_40px] items-center gap-2 rounded-2xl border p-2 transition sm:grid-cols-[40px_1fr_1fr_1fr_48px]', s.done ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-ink-800 bg-ink-900')}>
                  <button onClick={() => ex.items.length > 1 && removeSet(s)} title="Quitar serie" className="group grid h-8 w-8 place-items-center rounded-lg font-semibold text-ink-400">
                    <span className="group-hover:hidden">{n + 1}</span><Trash2 className="hidden h-3.5 w-3.5 group-hover:block" />
                  </button>
                  <span className="hidden text-sm text-ink-400 sm:block">{s.target_reps ? `${s.target_reps} ${ex.exercise.is_timed ? 's' : 'reps'}` : '—'}</span>
                  <Stepper value={s.weight} step={2.5} suffix="kg" onChange={(v) => patchSet(s.index, { weight: v })} />
                  <Stepper value={s.reps} step={1} onChange={(v) => patchSet(s.index, { reps: v })} />
                  <button onClick={() => toggleDone(s)} aria-label={s.done ? 'Desmarcar serie' : 'Completar serie'} className={cx('grid h-10 w-10 place-items-center justify-self-end rounded-xl transition', s.done ? 'bg-emerald-500 text-white' : 'border border-ink-600 text-ink-500 hover:border-emerald-400 hover:text-emerald-300')}>
                    <Check className="h-5 w-5" strokeWidth={3} />
                  </button>
                </div>
              ))}
              <button onClick={addSet} className="w-full rounded-2xl border border-dashed border-ink-700 py-2.5 text-sm text-ink-400 hover:border-ink-600 hover:text-white">+ Agregar serie</button>
            </div>

            {ex.exercise && <ExerciseSteps id={ex.exercise.id} />}
          </>
        ) : (
          <div className="mt-10 text-center">
            <p className="font-display text-2xl font-semibold text-white">Entreno libre</p>
            <p className="mt-1 text-ink-400">Agrega tu primer ejercicio para empezar.</p>
          </div>
        )}
        <Button variant="secondary" className="mt-6 w-full" icon={Plus} onClick={() => setPicker(true)}>Agregar ejercicio</Button>
        <button onClick={discard} className="mt-4 w-full text-center text-xs text-ink-500 hover:text-red-300">Descartar entreno</button>
      </main>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 px-4 pt-3 backdrop-blur">
        <div className="mx-auto max-w-3xl space-y-3">
          {rest && <RestTimer duration={rest.duration} startedAt={rest.startedAt} onDone={() => { if (rest.next !== null && rest.next < groups.length) setCurrent(rest.next); setRest(null) }} />}
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" icon={ChevronLeft} disabled={current === 0} onClick={() => setCurrent((c) => c - 1)} aria-label="Anterior" />
            {current < groups.length - 1 ? (
              <Button size="lg" className="flex-1" onClick={() => setCurrent((c) => c + 1)}>Siguiente ejercicio <ChevronRight className="h-4 w-4" /></Button>
            ) : (
              <Button size="lg" variant="success" className="flex-1" icon={Flag} disabled={!doneCount} onClick={() => setFinishing(true)}>Terminar entreno</Button>
            )}
          </div>
        </div>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addExercise} />
      {finishing && <FinishModal onClose={() => setFinishing(false)} onFinish={finish} pending={sets.length - doneCount} />}
    </div>
  )
}

function ExerciseSteps({ id }) {
  const [data, setData] = useState(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setData(null)
    setOpen(false)
  }, [id])
  const load = async () => {
    setOpen((o) => !o)
    if (!data) setData((await api.get(`/exercises/${id}/`)).data)
  }
  return (
    <div className="mt-4 rounded-2xl border border-ink-800 bg-ink-900">
      <button onClick={load} className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-ink-300"><span className="flex items-center gap-2"><Info className="h-4 w-4 text-brand" />Cómo hacerlo</span><ChevronRight className={cx('h-4 w-4 transition', open && 'rotate-90')} /></button>
      {open && data && (
        <ol className="space-y-2 px-4 pb-4">
          {data.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm text-ink-300"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand/15 text-[11px] font-semibold text-brand">{i + 1}</span>{s}</li>)}
        </ol>
      )}
    </div>
  )
}

function FinishModal({ onClose, onFinish, pending }) {
  const [feeling, setFeeling] = useState('good')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <Modal open onClose={onClose} title="¿Cómo te fue?" subtitle={pending ? `Quedan ${pending} series sin marcar: no se contarán.` : '¡Completaste todas las series!'}
      footer={<><Button variant="ghost" onClick={onClose}>Seguir entrenando</Button><Button variant="success" loading={saving} onClick={async () => { setSaving(true); await onFinish({ feeling, notes }); setSaving(false) }}>Guardar entreno</Button></>}>
      <div className="grid grid-cols-5 gap-2">
        {Object.entries(FEELINGS).map(([k, v]) => (
          <button key={k} onClick={() => setFeeling(k)} className={cx('rounded-xl border px-1 py-3 text-xs font-medium transition', feeling === k ? 'border-brand bg-brand/15 text-white' : 'border-ink-700 text-ink-400')}>{v}</button>
        ))}
      </div>
      <Textarea className="mt-4" rows={3} placeholder="Notas (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
    </Modal>
  )
}

function Summary({ session, onClose }) {
  const done = session.sets.filter((s) => s.done)
  const volume = done.reduce((a, s) => a + Number(s.weight) * s.reps, 0)
  const exercises = new Set(done.map((s) => s.exercise.id)).size
  const best = done.reduce((b, s) => (Number(s.weight) > Number(b?.weight || -1) ? s : b), null)
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-4">
      <div className="glow-brand pointer-events-none fixed inset-0" />
      <div className="relative w-full max-w-md animate-fade-up text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-brand text-white shadow-glow"><Trophy className="h-10 w-10" /></div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-white">¡Entreno completado!</h1>
        <p className="mt-1 text-ink-400">{session.title}</p>
        <div className="mt-8 grid grid-cols-3 gap-3">
          <div className="card p-4"><p className="kpi text-2xl">{session.duration_minutes || '—'}</p><p className="text-xs text-ink-400">minutos</p></div>
          <div className="card p-4"><p className="kpi text-2xl">{done.length}</p><p className="text-xs text-ink-400">series</p></div>
          <div className="card p-4"><p className="kpi text-2xl">{exercises}</p><p className="text-xs text-ink-400">ejercicios</p></div>
        </div>
        {volume > 0 && <p className="mt-4 text-sm text-ink-300">Volumen total: <span className="font-semibold text-white">{number(Math.round(volume))} kg</span>{best && Number(best.weight) > 0 && <> · Mayor peso: <span className="font-semibold text-white">{kg(best.weight)}</span> en {best.exercise.name}</>}</p>}
        <Button size="lg" className="mt-8 w-full" onClick={onClose}>Volver al inicio</Button>
      </div>
    </div>
  )
}
