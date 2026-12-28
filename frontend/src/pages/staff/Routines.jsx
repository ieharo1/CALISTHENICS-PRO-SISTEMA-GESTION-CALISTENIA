import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Copy, ListChecks, Plus, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { GOALS, LEVELS, WEEKDAYS_SHORT, cx, timeAgo } from '../../lib/format'
import { Badge, Button, Card, Empty, PageHeader, SearchBox, Select, Skeleton } from '../../components/ui'

export function RoutineCard({ r, actions }) {
  return (
    <Card className="flex flex-col transition hover:border-ink-700">
      <Link to={`/rutinas/${r.id}`} className="flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-white">{r.name}</h3>
          <Badge tone="brand">{GOALS[r.goal]}</Badge>
        </div>
        {r.description && <p className="mt-2 line-clamp-2 text-sm text-ink-400">{r.description}</p>}
        <div className="mt-4 flex gap-1">
          {WEEKDAYS_SHORT.map((d, i) => (
            <span key={d} className={cx('grid h-7 w-7 place-items-center rounded-lg text-[11px] font-semibold', r.weekdays?.includes(i) ? 'bg-brand text-white' : 'bg-ink-800 text-ink-500')}>{d}</span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400">
          <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{r.days_count} días · {r.weeks} semanas</span>
          <span className="flex items-center gap-1"><ListChecks className="h-3.5 w-3.5" />{r.exercises_count} ejercicios</span>
          {r.assigned_count !== undefined && <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{r.assigned_count} socios</span>}
        </div>
      </Link>
      <div className="mt-4 flex items-center justify-between border-t border-ink-800 pt-3 text-xs text-ink-500">
        <span>{LEVELS[r.level]} · {r.created_by_name || 'Equipo'} · {timeAgo(r.updated_at)}</span>
        {actions}
      </div>
    </Card>
  )
}

export default function Routines() {
  const [search, setSearch] = useState('')
  const [goal, setGoal] = useState('')
  const q = useDebounced(search)
  const { data, loading, reload } = useApi('/routines/', { search: q, goal, page_size: 60 })
  const duplicate = async (id) => {
    try {
      await api.post(`/routines/${id}/duplicate/`)
      toast.success('Rutina duplicada')
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  return (
    <div>
      <PageHeader title="Rutinas" subtitle="Plantillas del gimnasio para asignar a tus socios." actions={<Link to="/rutinas/nueva"><Button icon={Plus}>Nueva rutina</Button></Link>} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <SearchBox value={search} onChange={setSearch} className="flex-1" placeholder="Buscar rutina" />
        <Select value={goal} onChange={(e) => setGoal(e.target.value)} className="sm:w-56">
          <option value="">Todos los objetivos</option>
          {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : data?.results.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.results.map((r) => (
            <RoutineCard key={r.id} r={r} actions={<button onClick={() => duplicate(r.id)} className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-ink-800 hover:text-white"><Copy className="h-3.5 w-3.5" />Duplicar</button>} />
          ))}
        </div>
      ) : (
        <Empty icon={ListChecks} title="Aún no hay rutinas" text="Arma una rutina por días y asígnala a tus socios." action={<Link to="/rutinas/nueva"><Button icon={Plus}>Nueva rutina</Button></Link>} />
      )}
    </div>
  )
}
