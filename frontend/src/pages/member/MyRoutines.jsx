import { Link } from 'react-router-dom'
import { ListChecks, Plus } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { Button, Empty, PageHeader } from '../../components/ui'
import { RoutineCard } from '../staff/Routines'

export default function MyRoutines() {
  const { data } = useApi('/routines/')
  const { data: assignments } = useApi('/assignments/', { is_active: true })
  const activeId = assignments?.results[0]?.routine.id
  return (
    <div>
      <PageHeader title="Mis rutinas" subtitle="La rutina que te asignó tu entrenador y las que armes tú." actions={<Link to="/entrenar"><Button icon={Plus}>Entrenar</Button></Link>} />
      {data?.results.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.results.map((r) => <RoutineCard key={r.id} r={{ ...r, assigned_count: undefined }} actions={r.id === activeId && <span className="font-semibold text-brand">Vigente</span>} />)}
        </div>
      ) : <Empty icon={ListChecks} title="Aún no tienes rutinas" text="Tu entrenador te asignará una. Mientras, puedes hacer entrenos libres." />}
    </div>
  )
}
