import { Activity, CalendarCheck, Clock, Dumbbell, Flame, Layers, Trophy } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { kg, number, shortDate } from '../../lib/format'
import { Card, CardHeader, Empty, PageHeader, PageLoader, Progress, Stat, Tabs } from '../../components/ui'
import { BarsChart, Heatmap, TrendChart } from '../../components/charts'
import ExerciseMedia from '../../components/ExerciseMedia'
import { useState } from 'react'

export default function Stats() {
  const { data, loading } = useApi('/workouts/stats/')
  const { data: weight } = useApi('/measurements/summary/', { days: 365 })
  const [metric, setMetric] = useState('workouts')
  if (loading && !data) return <PageLoader />
  if (!data) return null
  const { totals, streak } = data
  const weekLabel = (w) => shortDate(w)
  const maxMuscle = Math.max(1, ...data.muscles_30d.map((m) => m.sets))
  return (
    <div className="space-y-6">
      <PageHeader title="Estadísticas" subtitle="Tu progreso y tus récords." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Entrenos" value={totals.workouts} icon={Dumbbell} hint={`${totals.this_month} este mes`} />
        <Stat label="Racha, semanas" value={streak.weeks} icon={Flame} tone="amber" hint={`${streak.this_week}/${streak.weekly_goal} esta semana`} />
        <Stat label="Horas entrenando" value={Math.round(totals.minutes / 60)} icon={Clock} tone="blue" hint={`${number(totals.minutes)} minutos`} />
        <Stat label="Toneladas levantadas" value={number(Math.round(totals.volume / 1000))} icon={Layers} tone="purple" hint={`${number(totals.sets)} series completas`} />
      </div>

      <Card>
        <CardHeader title="Actividad del último año" subtitle="Cada cuadro es un día" icon={CalendarCheck} />
        <Heatmap days={data.heatmap} />
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Últimas 12 semanas" icon={Activity} action={
            <Tabs value={metric} onChange={setMetric} tabs={[{ value: 'workouts', label: 'Entrenos' }, { value: 'sets', label: 'Series' }, { value: 'volume', label: 'Kg' }]} />
          } />
          <BarsChart data={data.weekly} x="week" y={metric} xFormatter={weekLabel} height={230} highlightLast formatter={(v) => (metric === 'volume' ? `${number(v)} kg` : v)} />
        </Card>
        <Card>
          <CardHeader title="Peso corporal" icon={Activity} />
          {weight?.series.length ? <TrendChart data={weight.series} y="weight" goal={weight.goal} height={230} formatter={(v) => kg(v)} /> : <Empty title="Sin registros de peso" />}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Récords personales" subtitle="Tu mejor serie en cada ejercicio" icon={Trophy} />
          {data.records.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.records.map((r) => (
                <li key={r.exercise_id} className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-2 ring-1 ring-white/[0.05]">
                  <ExerciseMedia exercise={{ name: r.exercise, images: r.images }} animate={false} compact className="h-14 w-14 shrink-0" rounded="rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{r.exercise}</p>
                    <p className="text-xs text-ink-500">{r.times} sesiones, {shortDate(r.date)}</p>
                  </div>
                  <div className="pr-2 text-right">
                    <p className="num text-2xl leading-none text-white">{r.weight > 0 ? kg(r.weight) : `${r.reps} ${r.is_timed ? 's' : 'reps'}`}</p>
                    <p className="mt-1 text-[11px] text-ink-500">{r.weight > 0 ? `× ${r.reps} reps` : 'mejor serie'}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <Empty icon={Trophy} title="Aún no hay récords" text="Completa tu primer entreno para empezar a medir." />}
        </Card>
        <Card>
          <CardHeader title="Músculos trabajados" subtitle="Series en los últimos 30 días" icon={Layers} />
          {data.muscles_30d.length ? (
            <ul className="space-y-3">
              {data.muscles_30d.map((m) => (
                <li key={m.muscle}>
                  <div className="mb-1 flex justify-between text-sm"><span className="text-ink-300">{m.muscle}</span><span className="font-semibold text-white">{m.sets}</span></div>
                  <Progress value={m.sets} max={maxMuscle} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-400">Sin datos todavía.</p>}
        </Card>
      </div>
    </div>
  )
}
