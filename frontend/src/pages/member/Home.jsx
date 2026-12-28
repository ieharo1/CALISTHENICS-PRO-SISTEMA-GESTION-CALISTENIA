import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { CalendarDays, Check, QrCode, ChevronRight, Trophy, Clock, CreditCard, Dumbbell, Flame, MessageSquareQuote, Moon, Play, Plus, Scale, Target } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, kg, parseDate, shortDate, signed, WEEKDAYS, WEEKDAYS_SHORT, weekdayDate } from '../../lib/format'
import { Button, Card, CardHeader, Empty, PageLoader, Progress } from '../../components/ui'
import { TrendChart } from '../../components/charts'
import MeasurementForm from '../../components/MeasurementForm'
import ExerciseMedia from '../../components/ExerciseMedia'
import { Medallion } from '../../components/Medallion'
import InstallApp from '../../components/InstallApp'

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

  const hero = week.in_progress_session ? null : today && !week.today_done ? today : null

  return (
    <div className="space-y-5">
      <InstallApp />
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm font-medium text-ink-400">{capitalize(weekdayDate(new Date()))}</p>
          <h1 className="mt-1 font-display text-[44px] font-bold leading-[0.9] text-white">Hola, {first}</h1>
        </div>
        <Link to="/mi-pase" className="flex items-center gap-2 rounded-2xl bg-white/[0.06] px-3.5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/[0.08] hover:bg-white/[0.1]">
          <QrCode className="h-5 w-5 text-brand" /><span>Mi pase</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Entreno de hoy */}
          <section className={cx('relative overflow-hidden rounded-hero', hero || week.in_progress_session ? 'hero-brand text-white' : 'card')}>
            {(hero || week.in_progress_session) && <div className="bg-tread absolute inset-0 opacity-50" />}
            <div className="relative p-6 sm:p-7">
              {week.in_progress_session ? (
                <>
                  <p className="text-sm font-semibold text-white/80">Entreno en curso</p>
                  <h2 className="mt-2 font-display text-[40px] font-bold leading-[0.92]">Te falta terminar el entreno</h2>
                  <p className="mt-2 text-white/80">Tus series están guardadas. Sigue donde lo dejaste.</p>
                  <Button size="xl" variant="light" className="mt-6 w-full sm:w-auto" icon={Play} onClick={() => start()}>Continuar entreno</Button>
                </>
              ) : hero ? (
                <>
                  <p className="text-sm font-semibold text-white/80">Entreno de hoy{week.routine && ` · ${week.routine.name}`}</p>
                  <h2 className="mt-2 font-display text-[44px] font-bold leading-[0.9] sm:text-[52px]">{hero.name}</h2>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-white/85">
                    <span className="flex items-center gap-1.5"><Dumbbell className="h-4 w-4" />{hero.exercises} ejercicios, {hero.sets} series</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />Unos {hero.estimated_minutes} min</span>
                  </div>
                  {hero.items?.length > 0 && (
                    <div className="no-scrollbar -mx-6 mt-5 flex gap-2.5 overflow-x-auto px-6 sm:-mx-7 sm:px-7">
                      {hero.items.map((it, i) => (
                        <div key={i} className="w-[104px] shrink-0">
                          <ExerciseMedia exercise={it} animate={false} compact className="aspect-square w-full" rounded="rounded-2xl" />
                          <p className="mt-1.5 line-clamp-2 text-xs font-semibold leading-tight">{it.name}</p>
                          <p className="text-[11px] text-white/70">{it.sets} × {it.reps}{it.is_timed ? ' s' : ''}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button size="xl" variant="light" className="mt-6 w-full sm:w-auto" icon={Play} loading={starting} onClick={() => start(hero.id)}>Empezar entreno</Button>
                </>
              ) : week.today_done ? (
                <>
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-400 text-ink-950"><Check className="h-6 w-6" strokeWidth={3} /></span>
                  <h2 className="mt-4 font-display text-[38px] font-bold leading-[0.92] text-white">Entreno de hoy hecho</h2>
                  <p className="mt-2 text-ink-400">{week.next ? `Lo próximo: ${week.next.name}, el ${WEEKDAYS[week.next.weekday].toLowerCase()}.` : 'Descansa y recupérate.'}</p>
                  <Link to="/estadisticas"><Button variant="secondary" size="lg" className="mt-5">Ver mi progreso</Button></Link>
                </>
              ) : week.routine ? (
                <>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink-400"><Moon className="h-4 w-4" />Hoy toca descanso</p>
                  {week.next && (
                    <>
                      <h2 className="mt-2 font-display text-[38px] font-bold leading-[0.92] text-white">Próximo: {week.next.name}</h2>
                      <p className="mt-2 text-sm text-ink-400">{WEEKDAYS[week.next.weekday]} {shortDate(week.next.date)}, {week.next.exercises} ejercicios, unos {week.next.estimated_minutes} min</p>
                    </>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    {week.next && <Button size="lg" icon={Play} loading={starting} onClick={() => start(week.next.id)}>Adelantar entreno</Button>}
                    <Button size="lg" variant="secondary" icon={Plus} onClick={() => start()}>Entreno libre</Button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-display text-[38px] font-bold leading-[0.92] text-white">Aún no tienes rutina</h2>
                  <p className="mt-2 text-ink-400">Pídele una a tu entrenador, o haz un entreno libre y registra tus series.</p>
                  <Button size="lg" className="mt-5" icon={Plus} loading={starting} onClick={() => start()}>Entreno libre</Button>
                </>
              )}
              {week.routine?.notes && (
                <div className={cx('mt-6 flex gap-3 rounded-2xl p-4', hero || week.in_progress_session ? 'bg-black/15' : 'bg-white/[0.04]')}>
                  <MessageSquareQuote className={cx('h-5 w-5 shrink-0', hero || week.in_progress_session ? 'text-white' : 'text-brand')} />
                  <p className={cx('text-sm', hero || week.in_progress_session ? 'text-white/90' : 'text-ink-300')}>{week.routine.notes}</p>
                </div>
              )}
            </div>
          </section>

          {/* Semana */}
          <Card>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h3 className="text-[15px] font-semibold text-white">Tu semana</h3>
              <span className="text-[13px] text-ink-400"><span className="num text-lg text-white">{streak.this_week}</span> de {streak.weekly_goal} entrenos</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {week.days.map((d) => (
                <div key={d.date} className={cx('flex flex-col items-center gap-1 rounded-2xl py-2.5', d.is_today ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.035]')}>
                  <span className={cx('text-[11px] font-semibold', d.is_today ? 'text-ink-600' : 'text-ink-500')}>{WEEKDAYS_SHORT[d.weekday]}</span>
                  <span className={cx('num text-[22px] leading-none', d.is_today ? 'text-ink-950' : 'text-ink-300')}>{parseDate(d.date).getDate()}</span>
                  <span className={cx('mt-0.5 grid h-5 w-5 place-items-center rounded-full', d.done ? 'bg-emerald-400 text-ink-950' : d.planned ? 'ring-2 ring-inset ring-brand' : d.is_today ? 'bg-ink-300' : 'bg-white/[0.06]')}>
                    {d.done && <Check className="h-3 w-3" strokeWidth={3.5} />}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-ink-500">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />Hecho</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full ring-2 ring-inset ring-brand" />Planeado</span>
            </div>
          </Card>

          {/* Peso */}
          <Card>
            <CardHeader title="Peso corporal" action={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setLogging(true)}>Registrar</Button>} />
            {weight.current ? (
              <>
                <div className="mb-3 flex flex-wrap items-end gap-x-6 gap-y-2">
                  <p><span className="kpi text-[52px]">{weight.current}</span><span className="ml-1.5 text-ink-400">kg</span></p>
                  <span className={cx('pb-1 text-sm font-semibold', weight.change_30d <= 0 ? 'text-emerald-300' : 'text-amber-300')}>{signed(weight.change_30d, ' kg')} en 30 días</span>
                  {weight.goal && <span className="flex items-center gap-1 pb-1 text-sm text-ink-400"><Target className="h-4 w-4 text-brand" />Meta {kg(weight.goal)}, {weight.to_goal > 0 ? `faltan ${kg(weight.to_goal)}` : 'lograda'}</span>}
                </div>
                <TrendChart data={weight.series} y="weight" goal={weight.goal} height={190} formatter={(v) => kg(v)} />
              </>
            ) : <Empty icon={Scale} title="Registra tu peso" text="Así verás tu evolución en una gráfica." action={<Button size="sm" onClick={() => setLogging(true)}>Registrar peso</Button>} />}
          </Card>
        </div>

        <div className="space-y-5">
          {/* Racha */}
          <Card className="relative overflow-hidden">
            <Flame className="absolute -right-4 -top-4 h-28 w-28 text-brand/10" strokeWidth={1.5} />
            <p className="text-[13px] font-medium text-ink-400">Racha</p>
            <p className="mt-2"><span className="kpi text-[72px]">{streak.weeks}</span><span className="ml-2 text-ink-400">semana{streak.weeks === 1 ? '' : 's'} seguidas</span></p>
            <div className="mt-5">
              <div className="mb-2 flex justify-between text-xs text-ink-400"><span>Meta de la semana</span><span className="font-semibold text-ink-100">{streak.this_week} de {streak.weekly_goal}</span></div>
              <Progress value={pct} tone={pct >= 100 ? 'green' : 'brand'} className="h-2.5" />
            </div>
            <p className="mt-4 text-xs text-ink-500">{streak.total} entrenos en total{streak.days > 1 ? `, ${streak.days} días seguidos` : ''}</p>
          </Card>

          <MedalsCard />

          <Link to="/mi-membresia" className="group block">
            <Card className="transition group-hover:bg-ink-850">
              <CardHeader title="Mi membresía" icon={CreditCard} action={<ChevronRight className="h-4 w-4 text-ink-500" />} />
              {subscription ? (
                <>
                  <p className="font-display text-2xl font-bold text-white">{subscription.plan.name}</p>
                  <p className={cx('mt-0.5 text-sm', subscription.days_left < 0 ? 'text-red-300' : subscription.days_left <= 7 ? 'text-amber-300' : 'text-ink-400')}>
                    {subscription.days_left < 0 ? `Venció el ${shortDate(subscription.end_date)}` : `Vence el ${shortDate(subscription.end_date)}, quedan ${subscription.days_left} días`}
                  </p>
                  <Progress className="mt-4" value={Math.max(0, subscription.plan.duration_days - Math.max(0, subscription.days_left))} max={subscription.plan.duration_days} tone={subscription.days_left <= 7 ? 'amber' : 'brand'} />
                </>
              ) : <p className="text-sm text-ink-400">Sin membresía activa. Acércate a recepción.</p>}
            </Card>
          </Link>
          <Card>
            <CardHeader title="Mis clases" icon={CalendarDays} action={<Link to="/mis-clases" className="text-sm font-semibold link">Reservar</Link>} />
            {bookings.length ? (
              <ul className="space-y-3">
                {bookings.map((b) => (
                  <li key={b.id} className="flex items-center gap-3">
                    <span className="num w-12 text-center text-lg leading-tight text-white">{b.gym_class.start_time.slice(0, 5)}</span>
                    <span className="h-9 w-1 rounded-full" style={{ background: b.gym_class.color }} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{b.gym_class.name}</span><span className="text-xs text-ink-500">{WEEKDAYS[b.gym_class.weekday]} {shortDate(b.date)}</span></span>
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

function MedalsCard() {
  const { data } = useApi('/achievements/')
  const { data: rank } = useApi('/ranking/', { metric: 'points', period: 'month' })
  if (!data) return null
  const last = data.items.filter((a) => a.unlocked).sort((a, b) => (a.unlocked_at < b.unlocked_at ? 1 : -1)).slice(0, 4)
  return (
    <Link to="/logros" className="group block">
      <Card className="transition group-hover:bg-ink-850">
        <CardHeader title="Medallas y ranking" icon={Trophy} action={<ChevronRight className="h-4 w-4 text-ink-500" />} />
        <div className="flex items-center gap-2">
          {last.length ? last.map((a) => <Medallion key={a.code} icon={a.icon} tier={a.tier} unlocked size={44} />) : <p className="text-sm text-ink-400">Tu primera medalla llega con tu primera entrada.</p>}
        </div>
        <div className="mt-4 flex items-end justify-between text-sm">
          <span className="text-ink-400">{data.unlocked} de {data.total} medallas</span>
          {rank?.me && <span className="font-semibold text-white">Puesto #{rank.me.position} del mes</span>}
        </div>
      </Card>
    </Link>
  )
}
