import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarDays, CreditCard, Dumbbell, LogIn, Phone, ScanLine, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { MEMBER_STATUS, money, shortDate, timeAgo, weekdayDate } from '../../lib/format'
import { useRole, useSession } from '../../store/session'
import { Avatar, Badge, Button, Card, CardHeader, Empty, PageHeader, Progress, Skeleton, Stat } from '../../components/ui'
import { BarsChart, Donut, TrendChart } from '../../components/charts'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export default function Dashboard() {
  const { data, loading } = useApi('/gym/dashboard/')
  const user = useSession((s) => s.user)
  const { isManager } = useRole()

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
        subtitle={`Así va ${data.gym.name} hoy.`}
        actions={
          <>
            <Link to="/recepcion"><Button icon={ScanLine}>Registrar entrada</Button></Link>
            {isManager && <Link to="/socios?nuevo=1"><Button variant="secondary" icon={UserPlus}>Nuevo socio</Button></Link>}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Socios activos" value={active} icon={Users} hint={`de ${data.members.total} registrados · ${data.members.new_this_month} nuevos este mes`} />
        <Stat label="Entradas hoy" value={data.checkins.today} icon={LogIn} tone="green" hint={`${data.checkins.week} en los últimos 7 días`} />
        {isManager ? (
          <Stat label="Ingresos del mes" value={money(data.revenue.this_month, cur)} icon={Wallet} tone="purple" hint={`${money(data.revenue.today, cur)} cobrados hoy`} />
        ) : (
          <Stat label="Entrenos esta semana" value={data.workouts_week} icon={Dumbbell} tone="purple" hint="registrados por los socios" />
        )}
        {isManager ? (
          <Stat label="Por cobrar" value={money(data.revenue.pending, cur)} icon={CreditCard} tone="amber" hint="saldos de membresías recientes" />
        ) : (
          <Stat label="Por vencer" value={status.expiring} icon={AlertTriangle} tone="amber" hint="en los próximos días" />
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Asistencia de los últimos 30 días" subtitle="Entradas registradas por día" icon={TrendingUp} />
          <TrendChart data={data.checkins.series} y="count" height={240} formatter={(v) => `${v} entradas`} domain={[0, 'auto']} />
        </Card>
        <Card>
          <CardHeader title="Estado de los socios" subtitle="Según su última membresía" icon={Users} />
          <div className="space-y-3">
            {Object.entries(MEMBER_STATUS).map(([key, s]) => (
              <Link key={key} to={`/socios?status=${key}`} className="block rounded-xl p-2 transition hover:bg-ink-850">
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <Badge tone={s.tone} dot>{s.label}</Badge>
                  <span className="font-semibold text-white">{status[key]}</span>
                </div>
                <Progress value={status[key]} max={data.members.total} tone={s.tone} />
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Vencen pronto" subtitle="Buen momento para ofrecer la renovación" icon={AlertTriangle}
            action={<Link to="/socios?status=expiring" className="text-xs link">Ver todos</Link>} />
          {data.expiring.length ? (
            <ul className="space-y-1">
              {data.expiring.map((m) => (
                <li key={m.id}>
                  <Link to={`/socios/${m.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-ink-850">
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
          <CardHeader title="Clases de hoy" icon={CalendarDays} action={<Link to="/clases" className="text-xs link">Horario</Link>} />
          {data.classes_today.length ? (
            <ul className="space-y-3">
              {data.classes_today.map((c) => (
                <li key={c.id} className="flex items-center gap-3">
                  <span className="w-12 font-mono text-sm text-ink-300">{c.start_time}</span>
                  <span className="h-9 w-1 rounded-full" style={{ background: c.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{c.name}</span>
                    <span className="block text-xs text-ink-500">{c.trainer || 'Sin entrenador'}</span>
                  </span>
                  <span className="text-right text-xs">
                    <span className="block font-semibold text-white">{c.booked}/{c.capacity}</span>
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
          <CardHeader title="Últimas entradas" icon={LogIn} action={<Link to="/recepcion" className="text-xs link">Recepción</Link>} />
          {data.checkins.recent.length ? (
            <ul className="space-y-1">
              {data.checkins.recent.map((c) => (
                <li key={c.id}>
                  <Link to={`/socios/${c.member_id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-ink-850">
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

      <div className="grid gap-6 xl:grid-cols-3">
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
