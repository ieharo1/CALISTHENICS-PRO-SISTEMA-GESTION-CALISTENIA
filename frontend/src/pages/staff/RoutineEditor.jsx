import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowDown, ArrowUp, GripVertical, Plus, Save, Trash2 } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { GOALS, LEVELS, WEEKDAYS } from '../../lib/format'
import { Button, Card, Field, IconButton, Input, PageHeader, PageLoader, Select, Textarea } from '../../components/ui'
import ExercisePicker from '../../components/ExercisePicker'
import ExerciseFigure from '../../components/ExerciseFigure'

const newDay = (i) => ({ key: crypto.randomUUID?.() || String(Math.random()), name: `Día ${i + 1}`, weekday: '', notes: '', exercises: [] })

export default function RoutineEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', description: '', level: 'beginner', goal: 'general', weeks: 4, days: [newDay(0)] })
  const [loading, setLoading] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)
  const [picker, setPicker] = useState(null)

  useEffect(() => {
    if (!id) return
    api.get(`/routines/${id}/`).then(({ data }) => {
      setForm({ ...data, days: data.days.map((d) => ({ ...d, key: String(d.id), weekday: d.weekday ?? '' })) })
      setLoading(false)
    })
  }, [id])

  const updateDay = (i, patch) => setForm((f) => ({ ...f, days: f.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) }))
  const updateItem = (di, ei, patch) => updateDay(di, { exercises: form.days[di].exercises.map((e, j) => (j === ei ? { ...e, ...patch } : e)) })
  const moveItem = (di, ei, dir) => {
    const list = [...form.days[di].exercises]
    const [it] = list.splice(ei, 1)
    list.splice(ei + dir, 0, it)
    updateDay(di, { exercises: list })
  }

  const save = async () => {
    if (!form.name.trim()) return toast.error('Ponle un nombre a la rutina.')
    setSaving(true)
    const body = {
      name: form.name, description: form.description, level: form.level, goal: form.goal, weeks: form.weeks,
      days: form.days.map((d, i) => ({
        name: d.name, notes: d.notes, order: i, weekday: d.weekday === '' ? null : Number(d.weekday),
        exercises: d.exercises.map((e, j) => ({
          exercise_id: e.exercise.id, order: j, sets: e.sets, reps_min: e.reps_min, reps_max: e.reps_max,
          rest_seconds: e.rest_seconds, target_weight: e.target_weight || null, notes: e.notes || '',
        })),
      })),
    }
    try {
      const { data } = id ? await api.put(`/routines/${id}/`, body) : await api.post('/routines/', body)
      toast.success('Rutina guardada')
      navigate(`/rutinas/${data.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader />
  return (
    <div>
      <PageHeader title={id ? 'Editar rutina' : 'Nueva rutina'} subtitle="Arma los días de entrenamiento. Si eliges el día de la semana, aparecerá en el plan semanal del socio."
        actions={<Button icon={Save} onClick={save} loading={saving}>Guardar rutina</Button>} />
      <Card className="mb-6">
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Nombre" className="md:col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej. Fuerza base · 3 días" /></Field>
          <Field label="Nivel"><Select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Objetivo"><Select value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Descripción" className="md:col-span-3"><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Duración (semanas)"><Input type="number" min="1" value={form.weeks} onChange={(e) => setForm({ ...form, weeks: e.target.value })} /></Field>
        </div>
      </Card>

      <div className="space-y-5">
        {form.days.map((day, di) => (
          <Card key={day.key}>
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end">
              <Field label={`Día ${di + 1}`} className="flex-1"><Input value={day.name} onChange={(e) => updateDay(di, { name: e.target.value })} /></Field>
              <Field label="Día de la semana" className="md:w-48">
                <Select value={day.weekday} onChange={(e) => updateDay(di, { weekday: e.target.value })}>
                  <option value="">Sin día fijo</option>
                  {WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}
                </Select>
              </Field>
              <IconButton icon={Trash2} label="Quitar día" onClick={() => setForm({ ...form, days: form.days.filter((_, j) => j !== di) })} />
            </div>
            <div className="space-y-2">
              {day.exercises.map((item, ei) => (
                <div key={ei} className="flex flex-col gap-3 rounded-xl border border-ink-800 bg-ink-850 p-3 lg:flex-row lg:items-center">
                  <div className="flex flex-1 items-center gap-3">
                    <GripVertical className="h-4 w-4 text-ink-600" />
                    <span className="h-12 w-14 shrink-0 rounded-lg bg-ink-900"><ExerciseFigure pattern={item.exercise.pattern} equipment={item.exercise.equipment} paused className="h-full w-full" /></span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{item.exercise.name}</p>
                      <p className="text-xs text-ink-500">{item.exercise.muscle_group_display}{item.exercise.is_timed && ' · en segundos'}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 lg:w-[420px]">
                    <Field label="Series"><Input type="number" min="1" value={item.sets} onChange={(e) => updateItem(di, ei, { sets: e.target.value })} /></Field>
                    <Field label={item.exercise.is_timed ? 'Seg. mín' : 'Reps mín'}><Input type="number" min="1" value={item.reps_min} onChange={(e) => updateItem(di, ei, { reps_min: e.target.value })} /></Field>
                    <Field label={item.exercise.is_timed ? 'Seg. máx' : 'Reps máx'}><Input type="number" min="1" value={item.reps_max} onChange={(e) => updateItem(di, ei, { reps_max: e.target.value })} /></Field>
                    <Field label="Descanso"><Input type="number" min="0" step="15" value={item.rest_seconds} onChange={(e) => updateItem(di, ei, { rest_seconds: e.target.value })} /></Field>
                  </div>
                  <div className="flex gap-1">
                    <IconButton icon={ArrowUp} label="Subir" disabled={ei === 0} onClick={() => moveItem(di, ei, -1)} />
                    <IconButton icon={ArrowDown} label="Bajar" disabled={ei === day.exercises.length - 1} onClick={() => moveItem(di, ei, 1)} />
                    <IconButton icon={Trash2} label="Quitar" onClick={() => updateDay(di, { exercises: day.exercises.filter((_, j) => j !== ei) })} />
                  </div>
                </div>
              ))}
            </div>
            <Button variant="secondary" size="sm" icon={Plus} className="mt-3" onClick={() => setPicker(di)}>Agregar ejercicio</Button>
          </Card>
        ))}
      </div>
      <Button variant="secondary" icon={Plus} className="mt-5" onClick={() => setForm({ ...form, days: [...form.days, newDay(form.days.length)] })}>Agregar día</Button>
      <ExercisePicker open={picker !== null} onClose={() => setPicker(null)}
        onPick={(exercise) => updateDay(picker, { exercises: [...form.days[picker].exercises, { exercise, sets: 3, reps_min: exercise.is_timed ? 30 : 8, reps_max: exercise.is_timed ? 45 : 12, rest_seconds: 90 }] })} />
    </div>
  )
}
