import { Link } from 'react-router-dom'
import { AlertTriangle, Rocket, CalendarDays, CreditCard, Dumbbell, LogIn, Phone, ScanLine, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { MEMBER_STATUS, cx, money, shortDate, timeAgo, weekdayDate } from '../../lib/format'
import { useBranch, useCan, useSession } from '../../store/session'
import { Avatar, Badge, Button, Card, CardHeader, Empty, PageHeader, Skeleton } from '../../components/ui'
import { BarsChart, Donut, TrendChart } from '../../components/charts'

function SetupBanner() {
  const can = useCan()
  const { data } = useApi(can('settings.manage') ? '/gym/setup/' : null)
  if (!data || data.dismissed || data.done === data.total) return null
  const next = data.steps.find((s) => !s.done)
  return (
    <Link to="/primeros-pasos" className="card flex items-center gap-4 p-5 transition hover:bg-white/[0.03]">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand/15 text-brand"><Rocket className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-white">Primeros pasos: {data.done} de {data.total}</span>
        <span className="block truncate text-sm text-ink-400">Siguiente: {next.title.toLowerCase()}</span>
      </span>
      <span className="hidden h-2 w-40 overflow-hidden rounded-full bg-white/[0.07] sm:block"><span className="block h-full rounded-full bg-brand" style={{ width: `${(100 * data.done) / data.total}%` }} /></span>
    </Link>
  )
}

const STATUS_BAR = { green: 'bg-emerald-400', amber: 'bg-amber-400', red: 'bg-red-400', blue: 'bg-sky-400', gray: 'bg-ink-500', brand: 'bg-brand', purple: 'bg-violet-400' }

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export default function Dashboard() {
  const { data, loading } = useApi('/gym/dashboard/')
  const user = useSession((s) => s.user)
  const can = useCan()
  const isManager = can('revenue.view')
  const { branch } = useBranch()
  const switchBranch = useSession((st) => st.switchBranch)

  if (loading && !data)
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32" />)}</div>
        <Skeleton className="h-80" />
      </div>
    )
  if (!data) return null
  const cur = data.gym.currency
  const status = data.members.by_status
  const active = status.active + status.expiring
  const hours = data.checkins.by_hour.map((count, hour) => ({ hour: `${hour}h`, count })).slice(5, 23)
  const months = data.revenue?.monthly.map((m) => ({ ...m, label: new Date(m.month + 'T00:00').toLocaleDateString('es-EC', { month: 'short' }) }))

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={weekdayDate(new Date())}
        title={`${greeting()}, ${user?.first_name || ''}`}
        subtitle={`Así va ${branch ? `la sede ${branch.name}` : data.gym.name} hoy.`}
        actions={
          <>
            <Link to="/recepcion"><Button icon={ScanLine}>Registrar entrada</Button></Link>
            {can('members.edit') && <Link to="/socios?nuevo=1"><Button variant="secondary" icon={UserPlus}>Nuevo socio</Button></Link>}
          </>
        }
      />

      <SetupBanner />

      <section className="card grid grid-cols-2 overflow-hidden xl:grid-cols-4">
        {[
          { label: 'Socios activos', value: active, icon: Users, hint: `de ${data.members.total}, ${data.members.new_this_month} nuevos este mes`, accent: true },
          { label: 'Entradas hoy', value: data.checkins.today, icon: LogIn, hint: `${data.checkins.week} en los últimos 7 días` },
          isManager
            ? { label: 'Ingresos del mes', value: money(data.revenue.this_month, cur), icon: Wallet, hint: `${money(data.revenue.today, cur)} cobrados hoy` }
            : { label: 'Entrenos esta semana', value: data.workouts_week, icon: Dumbbell, hint: 'registrados por los socios' },
          isManager
            ? { label: 'Por cobrar', value: money(data.revenue.pending, cur), icon: CreditCard, hint: 'saldos de membresías recientes', warn: data.revenue.pending > 0 }
            : { label: 'Por vencer', value: status.expiring, icon: AlertTriangle, hint: 'en los próximos días', warn: status.expiring > 0 },
        ].map((k, i) => (
          <div key={k.label} className={cx('relative p-5 sm:p-6', i % 2 === 1 && 'border-l border-white/[0.06]', i >= 2 && 'border-t border-white/[0.06] xl:border-t-0', i === 2 && 'xl:border-l')}>
            {k.accent && <span className="absolute inset-x-0 top-0 h-[3px] bg-brand" />}
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-ink-400">{k.label}</p>
              <k.icon className={cx('h-[18px] w-[18px]', k.warn ? 'text-amber-300' : 'text-ink-500')} />
            </div>
            <p className="kpi mt-3 text-[34px] sm:text-[46px]">{k.value}</p>
            <p className="mt-2 text-xs text-ink-400">{k.hint}</p>
          </div>
        ))}
      </section>

      {data.branches?.length > 1 && (
        <section>
          <h3 className="mb-3 text-[15px] font-semibold text-white">Sedes</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {data.branches.map((b) => (
              <button key={b.id} onClick={() => switchBranch(b.id)} className="card relative overflow-hidden p-5 text-left transition hover:bg-ink-850">
                <span className="absolute inset-y-0 left-0 w-1" style={{ background: b.color }} />
                <p className="font-display text-2xl font-bold text-white">{b.name}</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div><p className="num text-[30px] leading-none text-white">{b.active}</p><p className="text-[11px] text-ink-500">activos de {b.members}</p></div>
                  <div><p className="num text-[30px] leading-none text-white">{b.checkins_today}</p><p className="text-[11px] text-ink-500">entradas hoy</p></div>
                  {b.revenue_month !== undefined ? <div><p className="num text-[30px] leading-none text-white">{money(b.revenue_month, cur)}</p><p className="text-[11px] text-ink-500">este mes</p></div>
                    : <div><p className="num text-[30px] leading-none text-white">{b.checkins_30d}</p><p className="text-[11px] text-ink-500">en 30 días</p></div>}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Asistencia de los últimos 30 días" subtitle="Entradas registradas por día" icon={TrendingUp} />
          <TrendChart data={data.checkins.series} y="count" height={300} formatter={(v) => `${v} entradas`} domain={[0, 'auto']} />
        </Card>
        <Card>
          <CardHeader title="Estado de los socios" subtitle="Según su última membresía" icon={Users} />
          <p><span className="kpi text-[52px]">{data.members.total}</span><span className="ml-2 text-sm text-ink-400">socios registrados</span></p>
          <div className="mt-4 flex h-3 gap-[3px] overflow-hidden rounded-full">
            {Object.entries(MEMBER_STATUS).map(([key, s]) => status[key] > 0 && (
              <span key={key} className={STATUS_BAR[s.tone]} style={{ flexGrow: status[key] }} title={`${s.label}: ${status[key]}`} />
            ))}
          </div>
          <ul className="mt-5 space-y-0.5">
            {Object.entries(MEMBER_STATUS).map(([key, s]) => (
              <li key={key}>
                <Link to={`/socios?status=${key}`} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition hover:bg-white/[0.04]">
                  <span className={cx('h-2.5 w-2.5 rounded-full', STATUS_BAR[s.tone])} />
                  <span className="flex-1 text-ink-300">{s.label}</span>
                  <span className="num text-xl text-white">{status[key]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Vencen pronto" subtitle="Buen momento para ofrecer la renovación" icon={AlertTriangle}
            action={<Link to="/socios?status=expiring" className="text-sm font-semibold link">Ver todos</Link>} />
          {data.expiring.length ? (
            <ul className="space-y-1">
              {data.expiring.map((m) => (
                <li key={m.id}>
                  <Link to={`/socios/${m.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/[0.04]">
                    <Avatar name={m.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">{m.name}</span>
                      <span className="flex items-center gap-1 text-xs text-ink-500">{m.phone && <><Phone className="h-3 w-3" />{m.phone}</>}</span>
                    </span>
                    <Badge tone={m.days_left <= 2 ? 'red' : 'amber'}>{m.days_left === 0 ? 'hoy' : `${m.days_left} d`}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nadie vence esta semana" text="Todo en orden por aquí." />
          )}
        </Card>

        <Card>
          <CardHeader title="Clases de hoy" icon={CalendarDays} action={<Link to="/clases" className="text-sm font-semibold link">Horario</Link>} />
          {data.classes_today.length ? (
            <ul className="space-y-3">
              {data.classes_today.map((c) => (
                <li key={c.id} className="flex items-center gap-3">
                  <span className="num w-14 text-xl text-white">{c.start_time}</span>
                  <span className="h-9 w-1 rounded-full" style={{ background: c.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{c.name}</span>
                    <span className="block text-xs text-ink-500">{c.trainer || 'Sin entrenador'}</span>
                  </span>
                  <span className="text-right text-xs">
                    <span className="num block text-lg leading-tight text-white">{c.booked}/{c.capacity}</span>
                    <span className="text-ink-500">cupos</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Hoy no hay clases" />
          )}
        </Card>

        <Card>
          <CardHeader title="Últimas entradas" icon={LogIn} action={<Link to="/recepcion" className="text-sm font-semibold link">Recepción</Link>} />
          {data.checkins.recent.length ? (
            <ul className="space-y-1">
              {data.checkins.recent.map((c) => (
                <li key={c.id}>
                  <Link to={`/socios/${c.member_id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/[0.04]">
                    <Avatar name={c.name} initials={c.initials} size="xs" />
                    <span className="flex-1 truncate text-sm text-ink-200">{c.name}</span>
                    <span className="text-xs text-ink-500">{timeAgo(c.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Aún no hay entradas" />
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className={isManager ? 'xl:col-span-1' : 'xl:col-span-3'}>
          <CardHeader title="Horas pico" subtitle="Entradas por hora, últimos 30 días" icon={TrendingUp} />
          <BarsChart data={hours} x="hour" y="count" height={220} formatter={(v) => `${v} entradas`} />
        </Card>
        {isManager && (
          <>
            <Card>
              <CardHeader title="Ingresos por mes" subtitle="Pagos registrados" icon={Wallet} />
              <BarsChart data={months} x="label" y="total" height={220} formatter={(v) => money(v, cur)} highlightLast />
            </Card>
            <Card>
              <CardHeader title="Planes vigentes" subtitle="Membresías activas hoy" icon={CreditCard} />
              {data.revenue.plan_mix.length ? (
                <div className="grid grid-cols-[1fr_1.1fr] items-center gap-2">
                  <Donut data={data.revenue.plan_mix} nameKey="plan" valueKey="count" height={190} />
                  <ul className="space-y-2 text-sm">
                    {data.revenue.plan_mix.map((p) => (
                      <li key={p.plan} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                        <span className="flex-1 truncate text-ink-300">{p.plan}</span>
                        <span className="font-semibold text-white">{p.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Empty title="Sin membresías activas" />
              )}
            </Card>
          </>
        )}
      </div>
      <p className="text-center text-xs text-ink-600">Actualizado {shortDate(new Date())}</p>
    </div>
  )
}
