import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { CalendarDays, Check, ChevronRight, Clock, CreditCard, Dumbbell, Flame, MessageSquareQuote, Moon, Play, Plus, Scale, Target } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, kg, parseDate, shortDate, signed, WEEKDAYS, WEEKDAYS_SHORT, weekdayDate } from '../../lib/format'
import { Badge, Button, Card, CardHeader, Empty, PageLoader, Progress } from '../../components/ui'
import { TrendChart } from '../../components/charts'
import MeasurementForm from '../../components/MeasurementForm'

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)

export default function Home() {
  const { data, loading, reload } = useApi('/gym/home/')
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [logging, setLogging] = useState(false)
  if (loading && !data) return <PageLoader />
  if (!data) return null
  const { member, week, streak, weight, subscription, bookings } = data
  const first = member.user.first_name

  const start = async (dayId) => {
    if (week.in_progress_session) return navigate(`/entrenar/${week.in_progress_session}`)
    setStarting(true)
    try {
      const { data: s } = await api.post('/workouts/start/', dayId ? { routine_day: dayId } : {})
      navigate(`/entrenar/${s.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setStarting(false)
    }
  }
  const today = week.today
  const pct = Math.min(100, Math.round((streak.this_week / (streak.weekly_goal || 1)) * 100))

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm text-ink-400">{capitalize(weekdayDate(new Date()))}</p>
          <h1 className="font-display text-3xl font-semibold text-white">Hola, {first}</h1>
        </div>
        <Link to="/perfil" className="hidden text-sm text-ink-400 hover:text-white sm:block">#{member.code}</Link>
      </div>

      {/* Semana */}
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium text-ink-300">Esta semana {week.routine && <span className="text-ink-500">· {week.routine.name}</span>}</p>
          <span className="text-xs text-ink-500">{streak.this_week}/{streak.weekly_goal} entrenos</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {week.days.map((d) => (
            <div key={d.date} className={cx('flex flex-col items-center gap-1.5 rounded-2xl py-2.5', d.is_today ? 'bg-brand/15 ring-1 ring-brand/50' : 'bg-ink-850')}>
              <span className="text-[11px] font-medium text-ink-500">{WEEKDAYS_SHORT[d.weekday]}</span>
              <span className={cx('font-display text-lg font-semibold', d.is_today ? 'text-white' : 'text-ink-300')}>{parseDate(d.date).getDate()}</span>
              <span className={cx('grid h-5 w-5 place-items-center rounded-full', d.done ? 'bg-emerald-500 text-white' : d.planned ? 'border-2 border-brand/70' : 'bg-ink-800')}>
                {d.done && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Entreno de hoy */}
        <Card className="relative overflow-hidden lg:col-span-2">
          <div className="glow-brand absolute inset-0" />
          <div className="relative">
            {week.in_progress_session ? (
              <>
                <Badge tone="amber" dot>Entreno en curso</Badge>
                <h2 className="mt-3 font-display text-2xl font-semibold text-white">Tienes un entreno sin terminar</h2>
                <Button size="lg" className="mt-5" icon={Play} onClick={() => start()}>Continuar</Button>
              </>
            ) : today && !week.today_done ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-[.18em] text-brand">Entreno de hoy</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-white">{today.name}</h2>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-300">
                  <span className="flex items-center gap-1.5"><Dumbbell className="h-4 w-4 text-ink-500" />{today.exercises} ejercicios · {today.sets} series</span>
                  <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-ink-500" />~{today.estimated_minutes} min</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">{today.muscles.map((m) => <Badge key={m}>{m}</Badge>)}</div>
                <Button size="lg" className="mt-6" icon={Play} loading={starting} onClick={() => start(today.id)}>Empezar entreno</Button>
              </>
            ) : week.today_done ? (
              <>
                <Badge tone="green" dot>Hecho</Badge>
                <h2 className="mt-3 font-display text-2xl font-semibold text-white">¡Entreno de hoy completado!</h2>
                <p className="mt-1 text-ink-400">{week.next ? `Lo próximo: ${week.next.name}, el ${WEEKDAYS[week.next.weekday].toLowerCase()}.` : 'Descansa y recupérate.'}</p>
                <Link to="/estadisticas"><Button variant="secondary" className="mt-5">Ver mi progreso</Button></Link>
              </>
            ) : week.routine ? (
              <>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-ink-400"><Moon className="h-4 w-4" />Hoy toca descanso</p>
                {week.next && (
                  <>
                    <h2 className="mt-2 font-display text-2xl font-semibold text-white">Próximo: {week.next.name}</h2>
                    <p className="mt-1 text-sm text-ink-400">{WEEKDAYS[week.next.weekday]} {shortDate(week.next.date)} · {week.next.exercises} ejercicios · ~{week.next.estimated_minutes} min</p>
                  </>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  {week.next && <Button icon={Play} loading={starting} onClick={() => start(week.next.id)}>Adelantar entreno</Button>}
                  <Button variant="secondary" icon={Plus} onClick={() => start()}>Entreno libre</Button>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-semibold text-white">Aún no tienes rutina asignada</h2>
                <p className="mt-1 text-ink-400">Pídele una a tu entrenador o haz un entreno libre y registra tus series.</p>
                <Button className="mt-5" icon={Plus} loading={starting} onClick={() => start()}>Entreno libre</Button>
              </>
            )}
            {week.routine?.notes && (
              <div className="mt-6 flex gap-3 rounded-2xl border border-ink-800 bg-ink-900/70 p-4">
                <MessageSquareQuote className="h-5 w-5 shrink-0 text-brand" />
                <p className="text-sm text-ink-300">{week.routine.notes}</p>
              </div>
            )}
          </div>
        </Card>

        {/* Racha */}
        <Card>
          <CardHeader title="Racha" icon={Flame} />
          <div className="flex items-end gap-2">
            <span className="kpi text-5xl">{streak.weeks}</span>
            <span className="pb-1.5 text-ink-400">semana{streak.weeks === 1 ? '' : 's'} seguidas</span>
          </div>
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs text-ink-400"><span>Meta semanal</span><span>{streak.this_week} de {streak.weekly_goal}</span></div>
            <Progress value={pct} tone={pct >= 100 ? 'green' : 'brand'} />
          </div>
          <p className="mt-4 text-xs text-ink-500">{streak.total} entrenos en total{streak.days > 1 ? ` · ${streak.days} días seguidos` : ''}</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Peso */}
        <Card className="lg:col-span-2">
          <CardHeader title="Peso corporal" icon={Scale} action={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setLogging(true)}>Registrar</Button>} />
          {weight.current ? (
            <>
              <div className="mb-2 flex flex-wrap items-end gap-x-6 gap-y-2">
                <div><span className="kpi">{weight.current}</span><span className="ml-1 text-ink-400">kg</span></div>
                <span className={cx('text-sm font-semibold', weight.change_30d <= 0 ? 'text-emerald-300' : 'text-amber-300')}>{signed(weight.change_30d, ' kg')} en 30 días</span>
                {weight.goal && <span className="flex items-center gap-1 text-sm text-ink-400"><Target className="h-4 w-4 text-yellow-400" />Meta {kg(weight.goal)} · {weight.to_goal > 0 ? `faltan ${kg(weight.to_goal)}` : '¡lograda!'}</span>}
              </div>
              <TrendChart data={weight.series} y="weight" goal={weight.goal} height={180} formatter={(v) => kg(v)} />
            </>
          ) : <Empty icon={Scale} title="Registra tu peso" text="Así verás tu evolución en una gráfica." action={<Button size="sm" onClick={() => setLogging(true)}>Registrar peso</Button>} />}
        </Card>

        <div className="space-y-5">
          <Link to="/mi-membresia" className="block">
            <Card className="transition hover:border-ink-700">
              <CardHeader title="Mi membresía" icon={CreditCard} action={<ChevronRight className="h-4 w-4 text-ink-500" />} />
              {subscription ? (
                <>
                  <p className="font-semibold text-white">{subscription.plan.name}</p>
                  <p className={cx('text-sm', subscription.days_left < 0 ? 'text-red-300' : subscription.days_left <= 7 ? 'text-amber-300' : 'text-ink-400')}>
                    {subscription.days_left < 0 ? `Venció el ${shortDate(subscription.end_date)}` : `Vence el ${shortDate(subscription.end_date)} · ${subscription.days_left} días`}
                  </p>
                  <Progress className="mt-3" value={Math.max(0, subscription.plan.duration_days - Math.max(0, subscription.days_left))} max={subscription.plan.duration_days} tone={subscription.days_left <= 7 ? 'amber' : 'brand'} />
                </>
              ) : <p className="text-sm text-ink-400">Sin membresía activa. Acércate a recepción.</p>}
            </Card>
          </Link>
          <Card>
            <CardHeader title="Mis clases" icon={CalendarDays} action={<Link to="/mis-clases" className="text-xs link">Reservar</Link>} />
            {bookings.length ? (
              <ul className="space-y-2">
                {bookings.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 text-sm">
                    <span className="h-8 w-1 rounded-full" style={{ background: b.gym_class.color }} />
                    <span className="flex-1"><span className="block font-medium text-white">{b.gym_class.name}</span><span className="text-xs text-ink-500">{WEEKDAYS[b.gym_class.weekday]} {shortDate(b.date)} · {b.gym_class.start_time.slice(0, 5)}</span></span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-400">No tienes reservas próximas.</p>}
          </Card>
        </div>
      </div>
      {logging && <MeasurementForm open simple onClose={() => setLogging(false)} onSaved={reload} />}
    </div>
  )
}
