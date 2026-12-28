import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Dumbbell, Layers } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { FEELINGS, date, number } from '../../lib/format'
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
              <Card className="mb-3 flex flex-col gap-3 transition hover:border-ink-700 sm:flex-row sm:items-center">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand/15 text-brand"><Dumbbell className="h-5 w-5" /></div>
                <div className="flex-1">
                  <p className="font-semibold text-white">{w.title}</p>
                   <p className="text-sm text-ink-400 first-letter:uppercase">{date(w.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm text-ink-300">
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
