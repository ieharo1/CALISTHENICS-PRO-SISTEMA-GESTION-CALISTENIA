import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Check, ChevronLeft, ChevronRight, Flag, History, Info, Minus, Pause, Play, Plus, Trash2, Trophy, X } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { cx, FEELINGS, hexToRgb, kg, number, seconds, shortDate } from '../../lib/format'
import { useMembership } from '../../store/session'
import { Button, Modal, PageLoader, Textarea } from '../../components/ui'
import ExerciseMedia, { MediaCredit } from '../../components/ExerciseMedia'
import ExercisePicker from '../../components/ExercisePicker'
import RestTimer from '../../components/RestTimer'
import { Medallion } from '../../components/Medallion'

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
    <div className="flex min-w-0 items-center rounded-xl bg-ink-950/60 ring-1 ring-white/[0.07]">
      <button type="button" onClick={() => onChange(Math.max(min, +(Number(value) - step).toFixed(2)))} className="grid h-11 w-7 place-items-center text-ink-400 hover:text-white sm:w-9" aria-label="Menos"><Minus className="h-4 w-4" /></button>
      <input value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" className="num w-full min-w-0 bg-transparent text-center text-xl text-white outline-none" />
      {suffix && <span className="-ml-1 hidden pr-1 text-xs text-ink-500 sm:inline">{suffix}</span>}
      <button type="button" onClick={() => onChange(+(Number(value) + step).toFixed(2))} className="grid h-11 w-7 place-items-center text-ink-400 hover:text-white sm:w-9" aria-label="Más"><Plus className="h-4 w-4" /></button>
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

  const progress = sets.length ? (doneCount / sets.length) * 100 : 0

  return (
    <div className="min-h-screen bg-ink-950 pb-44">
      <header className="sticky top-0 z-20 bg-ink-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5">
          <button onClick={() => navigate('/inicio')} className="rounded-xl p-2 text-ink-400 hover:bg-white/[0.06] hover:text-white" aria-label="Salir (se guarda)"><X className="h-5 w-5" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{session.title}</p>
            <p className="text-xs text-ink-400">{doneCount} de {sets.length} series</p>
          </div>
          <p className="num text-[28px] leading-none text-white" aria-label="Tiempo de entreno">{seconds(elapsed)}</p>
          <Button size="sm" icon={Flag} onClick={() => setFinishing(true)} disabled={!doneCount}>Terminar</Button>
        </div>
        <div className="h-[3px] bg-white/[0.06]"><div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} /></div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4">
        {groups.length > 0 && (
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {groups.map((g, i) => {
              const complete = g.items.every((s) => s.done)
              return (
                <button key={g.key} onClick={() => setCurrent(i)} className={cx('flex shrink-0 items-center gap-2 rounded-xl py-1.5 pl-1.5 pr-3 text-[13px] font-semibold transition', i === current ? 'bg-ink-100 text-ink-950' : complete ? 'bg-emerald-500/12 text-emerald-300' : 'bg-white/[0.05] text-ink-400 hover:text-white')}>
                  <ExerciseMedia exercise={g.exercise} animate={false} compact className="h-7 w-7" rounded="rounded-lg" />
                  {complete && <Check className="h-3.5 w-3.5" strokeWidth={3} />}{g.exercise.name}
                </button>
              )
            })}
          </div>
        )}

        {ex ? (
          <>
            <div className="relative">
              <ExerciseMedia exercise={ex.exercise} paused={paused} className="aspect-[4/3] w-full sm:aspect-[16/9]" rounded="rounded-hero" />
              <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
                <span className="num rounded-full bg-ink-950/85 px-3 py-1 text-base text-white">{current + 1}<span className="text-ink-500"> / {groups.length}</span></span>
                {ex.exercise.images?.length > 1 && (
                  <button onClick={() => setPaused((p) => !p)} className="flex items-center gap-1.5 rounded-full bg-ink-950/85 px-3 py-1.5 text-xs font-semibold text-ink-100 hover:text-white">
                    {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}{paused ? 'Mover' : 'Pausar'}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5">
              <h2 className="font-display text-[34px] font-bold leading-none text-white sm:text-[40px]">{ex.exercise.name}</h2>
              <p className="mt-1.5 text-sm text-ink-400">{ex.exercise.muscle_group_display} · {ex.exercise.equipment_display}</p>
            </div>
            {last ? (
              <div className="mt-4 flex items-start gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/[0.05]">
                <History className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <div className="min-w-0 text-sm">
                  <p className="text-ink-400">La última vez, {shortDate(last.date)}</p>
                  <p className="mt-0.5 font-semibold text-white">{last.sets.map((s) => `${s.reps}${s.weight ? ` × ${s.weight} kg` : ''}`).join('   ·   ')}</p>
                </div>
              </div>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-400"><Info className="h-4 w-4" />Primera vez con este ejercicio. Anota tu marca.</p>
            )}

            <div className="mt-5 space-y-2">
              <div className="grid grid-cols-[32px_minmax(0,1fr)_minmax(0,1fr)_44px] items-center gap-2 px-2 text-xs font-medium text-ink-500 sm:grid-cols-[40px_1fr_1fr_1fr_48px]">
                <span>Serie</span><span className="hidden sm:block">Objetivo</span><span>Peso, kg</span><span>{ex.exercise.is_timed ? 'Segundos' : 'Reps'}</span><span />
              </div>
              {ex.items.map((s, n) => (
                <div key={s.index} className={cx('grid grid-cols-[32px_minmax(0,1fr)_minmax(0,1fr)_44px] items-center gap-2 rounded-2xl p-2 transition sm:grid-cols-[40px_1fr_1fr_1fr_48px]', s.done ? 'bg-emerald-500/[0.12] ring-1 ring-emerald-400/30' : 'bg-ink-900 ring-1 ring-white/[0.06]')}>
                  <button onClick={() => ex.items.length > 1 && removeSet(s)} title="Quitar serie" className={cx('group num grid h-9 w-8 place-items-center rounded-lg text-xl', s.done ? 'text-emerald-300' : 'text-ink-400')}>
                    <span className="group-hover:hidden">{n + 1}</span><Trash2 className="hidden h-3.5 w-3.5 group-hover:block" />
                  </button>
                  <span className="hidden text-sm text-ink-400 sm:block">{s.target_reps ? `${s.target_reps} ${ex.exercise.is_timed ? 's' : 'reps'}` : 'Libre'}</span>
                  <Stepper value={s.weight} step={2.5} suffix="kg" onChange={(v) => patchSet(s.index, { weight: v })} />
                  <Stepper value={s.reps} step={1} onChange={(v) => patchSet(s.index, { reps: v })} />
                  <button onClick={() => toggleDone(s)} aria-label={s.done ? 'Desmarcar serie' : 'Completar serie'} className={cx('grid h-11 w-11 place-items-center justify-self-end rounded-xl transition', s.done ? 'bg-emerald-400 text-ink-950' : 'bg-white/[0.06] text-ink-400 hover:bg-emerald-400/20 hover:text-emerald-300')}>
                    <Check className="h-5 w-5" strokeWidth={3} />
                  </button>
                </div>
              ))}
              <button onClick={addSet} className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-semibold text-ink-400 ring-1 ring-dashed ring-white/[0.08] hover:text-white"><Plus className="h-4 w-4" />Agregar serie</button>
            </div>

            {ex.exercise && <ExerciseSteps id={ex.exercise.id} hasImages={ex.exercise.images?.length > 0} />}
          </>
        ) : (
          <div className="bg-tread mt-6 rounded-hero px-6 py-14 text-center ring-1 ring-white/[0.06]">
            <p className="font-display text-4xl font-bold text-white">Entreno libre</p>
            <p className="mt-2 text-ink-400">Agrega tu primer ejercicio para empezar.</p>
          </div>
        )}
        <Button variant="secondary" size="lg" className="mt-6 w-full" icon={Plus} onClick={() => setPicker(true)}>Agregar ejercicio</Button>
        <button onClick={discard} className="mt-5 w-full text-center text-xs text-ink-500 hover:text-red-300">Descartar entreno</button>
      </main>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.06] bg-ink-950/95 px-4 pt-3 backdrop-blur-md">
        <div className="mx-auto max-w-3xl space-y-3">
          {rest && <RestTimer duration={rest.duration} startedAt={rest.startedAt} onDone={() => { if (rest.next !== null && rest.next < groups.length) setCurrent(rest.next); setRest(null) }} />}
          <div className="flex gap-3">
            <Button variant="secondary" size="xl" icon={ChevronLeft} disabled={current === 0} onClick={() => setCurrent((c) => c - 1)} aria-label="Anterior" className="px-5" />
            {current < groups.length - 1 ? (
              <Button size="xl" className="flex-1" onClick={() => setCurrent((c) => c + 1)}>Siguiente ejercicio <ChevronRight className="h-5 w-5" /></Button>
            ) : (
              <Button size="xl" variant="success" className="flex-1" icon={Flag} disabled={!doneCount} onClick={() => setFinishing(true)}>Terminar entreno</Button>
            )}
          </div>
        </div>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addExercise} />
      {finishing && <FinishModal onClose={() => setFinishing(false)} onFinish={finish} pending={sets.length - doneCount} />}
    </div>
  )
}

function ExerciseSteps({ id, hasImages }) {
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
    <div className="mt-4 rounded-2xl bg-ink-900 ring-1 ring-white/[0.06]">
      <button onClick={load} className="flex w-full items-center justify-between px-4 py-3.5 text-sm font-semibold text-ink-100"><span className="flex items-center gap-2"><Info className="h-4 w-4 text-brand" />Cómo hacerlo</span><ChevronRight className={cx('h-4 w-4 text-ink-400 transition', open && 'rotate-90')} /></button>
      {open && data && (
        <div className="px-4 pb-4">
          <ol className="space-y-3">
            {data.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm text-ink-300"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-sm text-white">{i + 1}</span>{s}</li>)}
          </ol>
          {hasImages && <MediaCredit className="mt-4" />}
        </div>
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
  useEffect(() => window.scrollTo(0, 0), [])
  return (
    <div className="min-h-screen bg-ink-950 px-4 py-8">
      <div className="relative mx-auto w-full max-w-md animate-fade-up">
        <div className="hero-brand relative overflow-hidden rounded-hero px-6 pb-7 pt-8 text-white">
          <div className="bg-tread absolute inset-0 opacity-60" />
          <Trophy className="relative h-10 w-10" />
          <h1 className="relative mt-5 font-display text-[46px] font-bold leading-[0.9]">Entreno completado</h1>
          <p className="relative mt-2 text-white/80">{session.title}</p>
          <div className="relative mt-8 grid grid-cols-3 gap-2">
            {[[session.duration_minutes || '—', 'minutos'], [done.length, 'series'], [exercises, 'ejercicios']].map(([v, l]) => (
              <div key={l} className="rounded-2xl bg-black/15 px-3 py-3">
                <p className="num text-[38px] leading-none">{v}</p>
                <p className="mt-1 text-xs text-white/75">{l}</p>
              </div>
            ))}
          </div>
        </div>
        {volume > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="card p-4"><p className="text-xs text-ink-400">Volumen total</p><p className="num mt-1 text-3xl text-white">{number(Math.round(volume))} <span className="text-lg text-ink-400">kg</span></p></div>
            {best && Number(best.weight) > 0 && <div className="card p-4"><p className="text-xs text-ink-400">Mayor peso</p><p className="num mt-1 text-3xl text-white">{kg(best.weight)}</p><p className="truncate text-xs text-ink-400">{best.exercise.name}</p></div>}
          </div>
        )}
        {session.achievements?.length > 0 && (
          <div className="mt-3 rounded-hero bg-ink-900 p-5 ring-1 ring-amber-300/30">
            <p className="text-xs font-semibold text-amber-200">{session.achievements.length === 1 ? 'Nueva medalla' : `${session.achievements.length} medallas nuevas`}</p>
            <div className="mt-3 space-y-3">
              {session.achievements.map((a) => (
                <div key={a.title} className="flex items-center gap-4">
                  <Medallion icon={a.icon} tier={a.tier} unlocked size={56} />
                  <div><p className="font-display text-2xl font-bold uppercase leading-none text-white">{a.title}</p><p className="mt-1 text-sm text-ink-400">{a.description}</p></div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="mt-3 space-y-1.5">
          {[...new Map(done.map((s) => [s.exercise.id, s.exercise])).values()].map((e) => (
            <div key={e.id} className="flex items-center gap-3 rounded-2xl bg-ink-900 p-2 ring-1 ring-white/[0.05]">
              <ExerciseMedia exercise={e} animate={false} compact className="h-12 w-12" rounded="rounded-xl" />
              <p className="flex-1 truncate text-sm font-semibold text-white">{e.name}</p>
              <p className="pr-2 text-xs text-ink-400">{done.filter((s) => s.exercise.id === e.id).length} series</p>
            </div>
          ))}
        </div>
        <Button size="xl" className="mt-6 w-full" onClick={onClose}>Volver al inicio</Button>
      </div>
    </div>
  )
}
