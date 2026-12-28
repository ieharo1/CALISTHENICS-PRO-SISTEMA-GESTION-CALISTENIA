import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Dumbbell, Play, Plus } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { WEEKDAYS, cx } from '../../lib/format'
import { useRole } from '../../store/session'
import { Badge, Button, Card, PageHeader, PageLoader } from '../../components/ui'

export default function StartWorkout() {
  const { isStaff } = useRole()
  const { data: home } = useApi(isStaff ? null : '/gym/home/')
  const routineId = home?.week.routine?.id
  const { data: routine } = useApi(routineId ? `/routines/${routineId}/` : null)
  const navigate = useNavigate()
  const [busy, setBusy] = useState(null)
  if (isStaff) return <Navigate to="/panel" replace />
  if (!home) return <PageLoader />
  if (home.week.in_progress_session) return <Navigate to={`/entrenar/${home.week.in_progress_session}`} replace />

  const start = async (dayId) => {
    setBusy(dayId || 'free')
    try {
      const { data } = await api.post('/workouts/start/', dayId ? { routine_day: dayId } : {})
      navigate(`/entrenar/${data.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(null)
    }
  }
  const todayId = home.week.today?.id
  return (
    <div>
      <PageHeader title="Entrenar" subtitle={routine ? `Tu rutina: ${routine.name}` : 'Elige qué vas a entrenar hoy.'} />
      <div className="grid gap-4 md:grid-cols-2">
        {(routine?.days || []).map((d) => (
          <Card key={d.id} className={cx('flex flex-col', d.id === todayId && 'border-brand/60 shadow-glow')}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{d.weekday !== null ? WEEKDAYS[d.weekday] : 'Sin día fijo'}</p>
                <h3 className="font-display text-xl font-semibold text-white">{d.name}</h3>
              </div>
              {d.id === todayId && <Badge tone="brand">Hoy</Badge>}
            </div>
            <p className="mt-2 flex-1 text-sm text-ink-400">{d.exercises.map((e) => e.exercise.name).join(' · ')}</p>
            <Button className="mt-4 self-start" icon={Play} loading={busy === d.id} onClick={() => start(d.id)}>Empezar</Button>
          </Card>
        ))}
        <Card className="flex flex-col border-dashed">
          <Dumbbell className="h-6 w-6 text-ink-500" />
          <h3 className="mt-2 font-display text-xl font-semibold text-white">Entreno libre</h3>
          <p className="mt-1 flex-1 text-sm text-ink-400">Elige los ejercicios sobre la marcha y registra tus series.</p>
          <Button variant="secondary" className="mt-4 self-start" icon={Plus} loading={busy === 'free'} onClick={() => start()}>Empezar libre</Button>
        </Card>
      </div>
    </div>
  )
}
