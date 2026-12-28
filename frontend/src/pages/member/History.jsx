import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Dumbbell, Layers } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { FEELINGS, date, number, parseDate } from '../../lib/format'
import { Badge, Card, Empty, PageHeader, Pagination, Skeleton } from '../../components/ui'

export default function History() {
  const [page, setPage] = useState(1)
  const { data, loading } = useApi('/workouts/', { mine: 1, page })
  return (
    <div>
      <PageHeader title="Historial" subtitle={data ? `${data.count} entrenos registrados` : ' '} />
      {loading && !data ? <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div> : data?.results.length ? (
        <div className="space-y-3">
          {data.results.map((w) => (
            <Link key={w.id} to={`/entrenar/${w.id}`}>
              <Card className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-3 transition hover:bg-ink-850">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-white/[0.05]">
                  <span className="num text-[26px] leading-none text-white">{parseDate(w.date).getDate()}</span>
                  <span className="text-[11px] font-semibold text-ink-400">{parseDate(w.date).toLocaleDateString('es-EC', { month: 'short' }).replace('.', '')}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white">{w.title}</p>
                   <p className="text-sm text-ink-400 first-letter:uppercase">{date(w.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-4 text-sm text-ink-300 sm:w-auto">
                  {!w.is_finished && <Badge tone="amber">En curso</Badge>}
                  <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-ink-500" />{w.duration_minutes ?? '—'} min</span>
                  <span className="flex items-center gap-1"><Layers className="h-4 w-4 text-ink-500" />{w.sets_done} series</span>
                  {w.volume > 0 && <span>{number(Math.round(w.volume))} kg</span>}
                  {w.feeling && <Badge>{FEELINGS[w.feeling]}</Badge>}
                </div>
              </Card>
            </Link>
          ))}
          <Pagination page={page} count={data.count} onChange={setPage} />
        </div>
      ) : <Empty icon={Dumbbell} title="Aún no entrenas con la app" text="Empieza tu primer entreno desde el inicio." action={<Link to="/entrenar" className="link">Entrenar ahora</Link>} />}
    </div>
  )
}
