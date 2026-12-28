import { Link } from 'react-router-dom'
import { Medal, Trophy } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { cx, date, number } from '../../lib/format'
import { Card, CardHeader, PageHeader, Progress, Skeleton } from '../../components/ui'
import { Medallion } from '../../components/Medallion'

export default function Achievements() {
  const { data } = useApi('/achievements/')
  if (!data) return <div><PageHeader title="Logros" /><Skeleton className="h-64" /></div>
  const fresh = new Set(data.new)
  return (
    <div>
      <PageHeader title="Logros" subtitle="Cada entrada, entreno y clase suma. Desbloquea medallas y sube en el ranking del gimnasio." />
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="relative overflow-hidden p-6 sm:p-7" pad={false}>
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-brand/15 blur-2xl" />
          <p className="text-[13px] font-medium text-ink-400">Medallas</p>
          <p className="kpi mt-3 text-[56px] leading-none">{data.unlocked}<span className="text-2xl text-ink-500"> / {data.total}</span></p>
          <Progress className="mt-4" value={data.unlocked} max={data.total} />
          {data.month && (
            <div className="mt-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-[13px] font-medium text-ink-400">Puntos este mes</p>
                <p className="kpi mt-1 text-[34px] text-brand">{number(data.month.points)}</p>
              </div>
              <Link to="/ranking" className="flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3.5 py-2 text-sm font-semibold text-white hover:bg-white/[0.1]"><Trophy className="h-4 w-4 text-brand" />Ver ranking</Link>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="Lo que tienes más cerca" icon={Medal} />
          <div className="space-y-4">
            {data.next.map((a) => (
              <div key={a.code} className="flex items-center gap-4">
                <Medallion icon={a.icon} tier={a.tier} unlocked={false} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2"><p className="truncate font-semibold text-white">{a.title}</p><p className="num shrink-0 text-sm text-ink-400">{number(a.value)} / {number(a.goal)}</p></div>
                  <p className="truncate text-xs text-ink-500">{a.description}</p>
                  <Progress className="mt-2" value={a.value} max={a.goal} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {data.items.map((a) => (
          <div key={a.code} className={cx('relative flex flex-col items-center rounded-card px-4 pb-5 pt-6 text-center ring-1', a.unlocked ? 'bg-ink-900 ring-white/[0.07]' : 'bg-ink-900/50 ring-white/[0.04]')}>
            {fresh.has(a.code) && <span className="absolute right-3 top-3 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-ink-950">Nuevo</span>}
            <Medallion icon={a.icon} tier={a.tier} unlocked={a.unlocked} size={72} />
            <p className={cx('mt-4 font-display text-xl font-bold uppercase leading-tight', a.unlocked ? 'text-white' : 'text-ink-400')}>{a.title}</p>
            <p className="mt-1 text-xs text-ink-500">{a.description}</p>
            <p className="mt-3 text-[11px] font-semibold text-ink-500">
              {a.unlocked ? `${a.tier_display} · ${date(a.unlocked_at, { day: 'numeric', month: 'short', year: 'numeric' })}` : `${number(a.value)} de ${number(a.goal)}`}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
