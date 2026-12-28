import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Apple, Plus, Sparkles, Trash2 } from 'lucide-react'
import api, { errorMessage } from '../lib/api'
import { useApi } from '../lib/useApi'
import { shortDate } from '../lib/format'
import { useCan } from '../store/session'
import { Button, Card, CardHeader, Empty, Field, Input, Modal, Select, Textarea, Toggle } from './ui'
import BmiGauge from './BmiGauge'
import { MacroSummary, MealList } from '../pages/member/Nutrition'

const GOALS = { lose: 'Bajar grasa', maintain: 'Mantener', gain: 'Ganar masa muscular' }
const MEAL_TEMPLATE = [
  { name: 'Desayuno', time: '07:00' }, { name: 'Media mañana', time: '10:30' }, { name: 'Almuerzo', time: '13:30' },
  { name: 'Antes de entrenar', time: '17:00' }, { name: 'Cena', time: '20:00' },
]

function split(total, parts) {
  return parts.map((p) => Math.round(total * p))
}

function PlanModal({ member, plan, onClose, onSaved }) {
  const [activity, setActivity] = useState('moderate')
  const [form, setForm] = useState(() => plan ? { ...plan, meals: plan.meals.map((m) => ({ ...m, time: m.time ? m.time.slice(0, 5) : '' })) } : {
    name: 'Plan de alimentación', goal: 'maintain', calories: '', protein_g: '', carbs_g: '', fat_g: '', water_l: 2.5, notes: '',
    start_date: new Date().toLocaleDateString('en-CA'), is_active: true, meals: [],
  })
  const { data: hint } = useApi('/nutrition-plans/suggest/', { member: member.id, activity, goal: form.goal })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const fromMacros = Number(form.protein_g || 0) * 4 + Number(form.carbs_g || 0) * 4 + Number(form.fat_g || 0) * 9

  const applySuggestion = () => {
    const s = hint.suggestion
    const shares = [0.25, 0.1, 0.3, 0.1, 0.25]
    const meals = MEAL_TEMPLATE.map((m, i) => ({
      ...m, foods: '', calories: split(s.calories, shares)[i], protein_g: split(s.protein_g, shares)[i],
      carbs_g: split(s.carbs_g, shares)[i], fat_g: split(s.fat_g, shares)[i],
    }))
    setForm({ ...form, calories: s.calories, protein_g: s.protein_g, carbs_g: s.carbs_g, fat_g: s.fat_g, water_l: s.water_l, meals: form.meals.length ? form.meals : meals })
  }
  const setMeal = (i, k, v) => setForm({ ...form, meals: form.meals.map((m, j) => (j === i ? { ...m, [k]: v } : m)) })
  const save = async () => {
    setSaving(true)
    setErrors({})
    try {
      const body = { ...form, member_id: member.id, meals: form.meals.map((m) => ({ ...m, time: m.time || null })) }
      if (plan) await api.patch(`/nutrition-plans/${plan.id}/`, body)
      else await api.post('/nutrition-plans/', body)
      toast.success(`Plan de nutrición guardado para ${member.user.first_name}`)
      onSaved()
      onClose()
    } catch (e) {
      setErrors(e.response?.data?.details || {})
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} size="xl" title={plan ? 'Editar plan de nutrición' : 'Nuevo plan de nutrición'} subtitle={member.user.full_name}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={saving}>Guardar plan</Button></>}>
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre del plan" error={errors.name?.[0]}><Input value={form.name} onChange={set('name')} /></Field>
            <Field label="Objetivo"><Select value={form.goal} onChange={set('goal')}>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <Field label="Calorías" error={errors.calories?.[0]} className="col-span-2 sm:col-span-1"><Input type="number" min="800" value={form.calories} onChange={set('calories')} /></Field>
            <Field label="Proteína (g)"><Input type="number" min="0" value={form.protein_g} onChange={set('protein_g')} /></Field>
            <Field label="Carbohidratos (g)"><Input type="number" min="0" value={form.carbs_g} onChange={set('carbs_g')} /></Field>
            <Field label="Grasas (g)"><Input type="number" min="0" value={form.fat_g} onChange={set('fat_g')} /></Field>
            <Field label="Agua (litros)"><Input type="number" step="0.1" min="0" value={form.water_l} onChange={set('water_l')} /></Field>
          </div>
          {fromMacros > 0 && <p className="text-xs text-ink-500">Los macros suman <span className="font-semibold text-ink-200">{fromMacros} kcal</span>.</p>}

          <div>
            <div className="mb-2 flex items-center justify-between"><span className="label mb-0">Comidas</span><Button size="sm" variant="secondary" icon={Plus} onClick={() => setForm({ ...form, meals: [...form.meals, { name: 'Comida', time: '', foods: '', calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }] })}>Agregar comida</Button></div>
            <div className="space-y-3">
              {form.meals.map((m, i) => (
                <div key={i} className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.05]">
                  <div className="grid grid-cols-[1fr_110px_36px] gap-2">
                    <Input value={m.name} onChange={(e) => setMeal(i, 'name', e.target.value)} aria-label="Nombre de la comida" />
                    <Input type="time" value={m.time || ''} onChange={(e) => setMeal(i, 'time', e.target.value)} aria-label="Hora" />
                    <button type="button" onClick={() => setForm({ ...form, meals: form.meals.filter((_, j) => j !== i) })} aria-label="Quitar comida" className="grid place-items-center rounded-xl text-ink-500 hover:bg-white/[0.06] hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <Textarea rows={2} className="mt-2" value={m.foods} onChange={(e) => setMeal(i, 'foods', e.target.value)} placeholder={'Un alimento por línea, por ejemplo:\\n2 huevos revueltos\\n1 taza de avena con fruta'} />
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {[['calories', 'kcal'], ['protein_g', 'Proteína'], ['carbs_g', 'Carbos'], ['fat_g', 'Grasas']].map(([k, l]) => (
                      <label key={k} className="block"><span className="text-[11px] text-ink-500">{l}</span><Input type="number" min="0" value={m[k]} onChange={(e) => setMeal(i, k, e.target.value)} className="py-1.5" /></label>
                    ))}
                  </div>
                </div>
              ))}
              {!form.meals.length && <p className="text-sm text-ink-500">Usa la sugerencia para armar cinco comidas repartidas, o agrégalas a mano.</p>}
            </div>
          </div>
          <Field label="Indicaciones para el socio"><Textarea rows={3} value={form.notes} onChange={set('notes')} placeholder="Ej. Toma agua antes de cada comida. Evita bebidas azucaradas." /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Desde"><Input type="date" value={form.start_date || ''} onChange={set('start_date')} /></Field>
            <div className="pt-6"><Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Plan vigente" description="Reemplaza al plan vigente anterior." /></div>
          </div>
        </div>
        <aside className="space-y-4">
          <div className="rounded-2xl bg-brand/10 p-4 ring-1 ring-brand/30">
            <p className="flex items-center gap-2 text-sm font-semibold text-white"><Sparkles className="h-4 w-4 text-brand" />Sugerencia</p>
            {hint?.suggestion ? (
              <>
                <p className="mt-1 text-xs text-ink-400">Con {hint.weight} kg, {hint.height} cm y {hint.age} años (fórmula de Mifflin-St Jeor).</p>
                <label className="mt-3 block"><span className="text-[11px] text-ink-400">Actividad</span>
                  <Select value={activity} onChange={(e) => setActivity(e.target.value)} className="py-2">{hint.activities.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}</Select>
                </label>
                <p className="num mt-3 text-[40px] leading-none text-white">{hint.suggestion.calories}<span className="text-base text-ink-400"> kcal</span></p>
                <p className="mt-1 text-xs text-ink-300">P {hint.suggestion.protein_g} g · C {hint.suggestion.carbs_g} g · G {hint.suggestion.fat_g} g</p>
                <p className="text-[11px] text-ink-500">Mantenimiento: {hint.suggestion.tdee} kcal</p>
                <Button size="sm" className="mt-3 w-full" onClick={applySuggestion}>Usar sugerencia</Button>
              </>
            ) : <p className="mt-2 text-xs text-ink-400">Para sugerir calorías falta: {hint?.missing?.join(', ') || '…'}. Complétalo en la ficha o en una evaluación.</p>}
          </div>
          {hint?.bmi && <div className="rounded-2xl bg-white/[0.04] p-4"><p className="text-xs text-ink-400">IMC</p><BmiGauge value={hint.bmi} category={hint.bmi_category} /></div>}
        </aside>
      </div>
    </Modal>
  )
}

export default function NutritionTab({ member }) {
  const can = useCan()
  const { data, reload } = useApi('/nutrition-plans/', { member: member.id, page_size: 10 })
  const [editing, setEditing] = useState(null)
  const plans = data?.results || []
  const active = plans.find((p) => p.is_active)
  useEffect(() => setEditing(null), [member.id])
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {active ? (
          <>
            <Card>
              <CardHeader title={active.name} subtitle={`${active.goal_display}${active.start_date ? `, desde el ${shortDate(active.start_date)}` : ''}`} icon={Apple}
                action={can('nutrition.manage') && <Button size="sm" variant="secondary" onClick={() => setEditing(active)}>Editar</Button>} />
              <MacroSummary plan={active} />
            </Card>
            <Card><CardHeader title="Comidas" /><MealList meals={active.meals} /></Card>
          </>
        ) : (
          <Empty icon={Apple} title="Sin plan de nutrición" text="Arma uno con las calorías y macros sugeridos según su peso, estatura, edad y objetivo."
            action={can('nutrition.manage') && <Button icon={Plus} onClick={() => setEditing({})}>Crear plan</Button>} />
        )}
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader title="IMC" subtitle={member.height_cm ? `Estatura ${member.height_cm} cm` : 'Agrega la estatura en la ficha'} />
          {member.bmi ? <BmiGauge value={member.bmi.value} category={member.bmi.category} /> : <p className="text-sm text-ink-400">Falta la estatura o un registro de peso.</p>}
        </Card>
        {plans.length > 0 && (
          <Card>
            <CardHeader title="Planes" action={can('nutrition.manage') && <Button size="sm" icon={Plus} onClick={() => setEditing({})}>Nuevo</Button>} />
            <ul className="space-y-1">
              {plans.map((p) => (
                <li key={p.id}><button onClick={() => can('nutrition.manage') && setEditing(p)} className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-sm hover:bg-white/[0.04]">
                  <span><span className="block font-semibold text-white">{p.name}</span><span className="text-xs text-ink-500">{p.calories} kcal · {shortDate(p.created_at)}</span></span>
                  {p.is_active && <span className="chip bg-emerald-500/15 text-emerald-300">Vigente</span>}
                </button></li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      {editing && <PlanModal member={member} plan={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  )
}
