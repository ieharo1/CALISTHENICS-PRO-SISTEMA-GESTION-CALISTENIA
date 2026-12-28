import { Apple, Clock, Droplets, Flame } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { cx, shortDate } from '../../lib/format'
import { Card, CardHeader, Empty, PageHeader, PageLoader } from '../../components/ui'
import { Donut } from '../../components/charts'

export const MACRO_COLORS = { protein_g: '#38BDF8', carbs_g: 'rgb(var(--brand))', fat_g: '#FBBF24' }
const MACRO_LABEL = { protein_g: 'Proteína', carbs_g: 'Carbohidratos', fat_g: 'Grasas' }

export function MacroSummary({ plan }) {
  const kcal = { protein_g: plan.protein_g * 4, carbs_g: plan.carbs_g * 4, fat_g: plan.fat_g * 9 }
  const total = kcal.protein_g + kcal.carbs_g + kcal.fat_g || 1
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[200px_1fr]">
      <div className="relative mx-auto w-[200px]">
        <Donut data={Object.keys(kcal).map((k) => ({ name: MACRO_LABEL[k], value: kcal[k], color: MACRO_COLORS[k] }))} height={200} />
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="num text-[40px] leading-none text-white">{plan.calories}</p><p className="text-xs text-ink-400">kcal al día</p></div>
        </div>
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-1">
        {Object.keys(kcal).map((k) => (
          <li key={k} className="rounded-2xl bg-white/[0.04] p-3">
            <p className="flex items-center gap-2 text-xs text-ink-400"><span className="h-2 w-2 rounded-full" style={{ background: MACRO_COLORS[k] }} />{MACRO_LABEL[k]}</p>
            <p className="num mt-1 text-[28px] leading-none text-white">{plan[k]}<span className="text-base text-ink-400"> g</span></p>
            <p className="text-[11px] text-ink-500">{Math.round((kcal[k] / total) * 100)}% de las calorías</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function MealList({ meals }) {
  if (!meals?.length) return <p className="text-sm text-ink-400">Tu entrenador aún no detalló las comidas.</p>
  return (
    <ol className="relative space-y-3 before:absolute before:bottom-3 before:left-[27px] before:top-3 before:w-px before:bg-white/[0.08]">
      {meals.map((m) => (
        <li key={m.id || m.name} className="relative flex gap-4">
          <span className="num relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ink-850 text-lg text-white ring-1 ring-white/[0.08]">{m.time ? m.time.slice(0, 5) : '—'}</span>
          <div className="min-w-0 flex-1 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.05]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold text-white">{m.name}</p>
              <p className="text-xs text-ink-400"><span className="num text-base text-ink-100">{m.calories}</span> kcal · P {m.protein_g} · C {m.carbs_g} · G {m.fat_g}</p>
            </div>
            {m.foods_list?.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {m.foods_list.map((f) => <li key={f} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-ink-200">{f}</li>)}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function Nutrition() {
  const { data: plan, loading } = useApi('/nutrition-plans/mine/')
  const { data: body } = useApi('/measurements/summary/', { days: 30 })
  if (loading && plan === null) return <PageLoader />
  return (
    <div className="space-y-6">
      <PageHeader title="Nutrición" subtitle={plan ? `${plan.name}, armado por ${plan.created_by_name || 'tu entrenador'}${plan.start_date ? ` desde el ${shortDate(plan.start_date)}` : ''}.` : 'Tu plan de comidas y tus números del día.'} />
      {plan ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader title="Tus macros del día" subtitle={plan.goal_display} icon={Flame} />
              <MacroSummary plan={plan} />
            </Card>
            <Card>
              <CardHeader title="Comidas" icon={Clock} />
              <MealList meals={plan.meals} />
            </Card>
          </div>
          <div className="space-y-6">
            <Card className="relative overflow-hidden">
              <Droplets className="absolute -right-4 -top-4 h-28 w-28 text-sky-400/10" />
              <p className="text-[13px] font-medium text-ink-400">Agua al día</p>
              <p className="mt-2"><span className="kpi text-[60px]">{plan.water_l}</span><span className="ml-2 text-ink-400">litros</span></p>
            </Card>
            {body?.bmi && (
              <Card>
                <p className="text-[13px] font-medium text-ink-400">Tu IMC</p>
                <p className="mt-2 flex items-end gap-3"><span className="kpi text-[56px]">{body.bmi}</span><span className={cx('mb-2 chip', { green: 'bg-emerald-500/15 text-emerald-300', amber: 'bg-amber-500/15 text-amber-300', red: 'bg-red-500/15 text-red-300', blue: 'bg-sky-500/15 text-sky-300' }[body.bmi_category.tone])}>{body.bmi_category.label}</span></p>
              </Card>
            )}
            {plan.notes && (
              <Card>
                <CardHeader title="Indicaciones" />
                <p className="whitespace-pre-line text-sm text-ink-300">{plan.notes}</p>
              </Card>
            )}
          </div>
        </div>
      ) : <Empty icon={Apple} title="Aún no tienes plan de nutrición" text="Pídeselo a tu entrenador: lo arma con tu peso, tu objetivo y tus horarios." />}
    </div>
  )
}
