import { useState } from 'react'
import toast from 'react-hot-toast'
import { BookOpen, History, Plus, Trophy } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { EQUIPMENT, LEVELS, MUSCLES, PATTERNS, cx, kg, shortDate } from '../../lib/format'
import { useRole } from '../../store/session'
import { Badge, Button, Empty, Field, Input, Modal, PageHeader, SearchBox, Select, Skeleton, Textarea, Toggle } from '../../components/ui'
import { TrendChart } from '../../components/charts'
import ExerciseMedia, { MediaCredit } from '../../components/ExerciseMedia'

function ExerciseDetail({ exercise, onClose }) {
  const { isMember } = useRole()
  const { data: history } = useApi(isMember ? `/exercises/${exercise.id}/history/` : null)
  return (
    <Modal open onClose={onClose} title={exercise.name} subtitle={`${exercise.muscle_group_display} · ${exercise.equipment_display}`} size="lg">
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <ExerciseMedia exercise={exercise} className="aspect-square w-full" rounded="rounded-[22px]" />
          {exercise.images?.length > 0 && <MediaCredit className="mt-2" />}
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="brand">{exercise.difficulty_display}</Badge><Badge>{exercise.pattern_display}</Badge>{exercise.is_timed && <Badge tone="blue">Por tiempo</Badge>}
          </div>
          {exercise.description && <p className="mt-3 text-sm text-ink-300">{exercise.description}</p>}
          {exercise.secondary_muscles && <p className="mt-2 text-xs text-ink-500">También trabaja: {exercise.secondary_muscles}</p>}
          {exercise.steps.length > 0 && (
            <ol className="mt-4 space-y-2">
              {exercise.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm text-ink-200"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-sm text-white">{i + 1}</span>{s}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
      {history && (history.series.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white/[0.04] p-4"><p className="flex items-center gap-1 text-xs text-ink-500"><Trophy className="h-3.5 w-3.5" />Tu mejor marca</p>
            <p className="kpi mt-1 text-2xl">{history.best.max_weight ? kg(history.best.max_weight) : `${history.best.max_reps} ${exercise.is_timed ? 's' : 'reps'}`}</p>
            {history.best.estimated_1rm > 0 && <p className="text-xs text-ink-400">1RM estimado {kg(history.best.estimated_1rm)}</p>}</div>
          <div className="rounded-2xl bg-white/[0.04] p-4"><p className="flex items-center gap-1 text-xs text-ink-500"><History className="h-3.5 w-3.5" />La última vez · {shortDate(history.last?.date)}</p>
            <p className="mt-1 text-sm text-ink-200">{history.last?.sets.map((s) => `${s.reps}${s.weight ? `×${s.weight}kg` : ''}`).join(' · ')}</p></div>
          <div className="rounded-2xl bg-white/[0.04] p-3 md:col-span-1"><TrendChart data={history.series} y={history.best.max_weight ? 'best_weight' : 'best_reps'} height={110} /></div>
        </div>
      ) : <p className="mt-6 text-sm text-ink-500">Todavía no has registrado este ejercicio.</p>)}
    </Modal>
  )
}

function NewExercise({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', muscle_group: 'chest', difficulty: 'beginner', equipment: 'bodyweight', pattern: 'push', description: '', instructions: '', is_timed: false })
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = async () => {
    setSaving(true)
    try {
      await api.post('/exercises/', form)
      toast.success('Ejercicio creado')
      onSaved()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Nuevo ejercicio" subtitle="Solo lo verá tu gimnasio." size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>Crear</Button></>}>
      <div className="grid gap-5 md:grid-cols-[1fr_200px]">
        <div className="space-y-4">
          <Field label="Nombre"><Input value={form.name} onChange={set('name')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Músculo principal"><Select value={form.muscle_group} onChange={set('muscle_group')}>{Object.entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Nivel"><Select value={form.difficulty} onChange={set('difficulty')}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Equipo"><Select value={form.equipment} onChange={set('equipment')}>{Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Tipo de movimiento"><Select value={form.pattern} onChange={set('pattern')}>{Object.entries(PATTERNS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </div>
          <Field label="Descripción"><Textarea rows={2} value={form.description} onChange={set('description')} /></Field>
          <Field label="Pasos" hint="Un paso por línea."><Textarea rows={4} value={form.instructions} onChange={set('instructions')} /></Field>
          <Toggle checked={form.is_timed} onChange={(v) => setForm({ ...form, is_timed: v })} label="Se mide en segundos" description="Para isométricos como la plancha." />
        </div>
        <div>
          <ExerciseMedia exercise={{ name: form.name || 'Tu ejercicio', muscle_group: form.muscle_group }} className="aspect-square w-full" />
          <p className="mt-2 text-xs text-ink-500">Así se verá en la biblioteca y en el entreno.</p>
        </div>
      </div>
    </Modal>
  )
}

export default function Exercises() {
  const { isStaff } = useRole()
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState('')
  const [equipment, setEquipment] = useState('')
  const [selected, setSelected] = useState(null)
  const [creating, setCreating] = useState(false)
  const q = useDebounced(search)
  const { data, loading, reload } = useApi('/exercises/', { search: q, muscle_group: muscle, equipment, page_size: 100 })
  return (
    <div>
      <PageHeader title="Biblioteca de ejercicios" subtitle={data ? `${data.count} ejercicios con la técnica ilustrada paso a paso.` : ' '}
        actions={isStaff && <Button icon={Plus} onClick={() => setCreating(true)}>Nuevo ejercicio</Button>} />
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <SearchBox value={search} onChange={setSearch} className="flex-1" placeholder="Buscar ejercicio" />
        <Select value={equipment} onChange={(e) => setEquipment(e.target.value)} className="md:w-52">
          <option value="">Cualquier equipo</option>
          {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {[['', 'Todos'], ...Object.entries(MUSCLES)].map(([k, v]) => (
          <button key={k} onClick={() => setMuscle(k)} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition', muscle === k ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white')}>{v}</button>
        ))}
      </div>
      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
      ) : data?.results.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {data.results.map((e) => (
            <button key={e.id} onClick={() => setSelected(e)} className="group rounded-[20px] bg-ink-900 p-2 text-left ring-1 ring-white/[0.06] transition hover:bg-ink-850 hover:ring-white/[0.12]">
              <ExerciseMedia exercise={e} animate="hover" className="aspect-[4/3] w-full" rounded="rounded-[14px]" />
              <div className="px-2 pb-2 pt-3">
                <p className="font-display text-[21px] font-bold leading-[1.02] text-white">{e.name}</p>
                <p className="mt-1.5 text-xs text-ink-400">{e.muscle_group_display} · {e.equipment_display}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className={cx('h-1.5 w-1.5 rounded-full', e.difficulty === 'advanced' ? 'bg-red-400' : e.difficulty === 'intermediate' ? 'bg-amber-400' : 'bg-emerald-400')} />
                  <span className="text-xs font-semibold text-ink-300">{e.difficulty_display}</span>
                  {e.is_custom && <Badge tone="brand" className="ml-1">Propio</Badge>}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : <Empty icon={BookOpen} title="No hay ejercicios con ese filtro" text="Prueba con otro músculo o equipo." />}
      {selected && <ExerciseDetail exercise={selected} onClose={() => setSelected(null)} />}
      {creating && <NewExercise onClose={() => setCreating(false)} onSaved={reload} />}
    </div>
  )
}
