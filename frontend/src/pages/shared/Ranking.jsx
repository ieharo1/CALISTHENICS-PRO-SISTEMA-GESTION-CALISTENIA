import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { EyeOff, Trophy } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, number } from '../../lib/format'
import { useRole } from '../../store/session'
import { Avatar, Card, Empty, PageHeader, Skeleton, Tabs, Toggle } from '../../components/ui'

const UNIT = { points: 'pts', visits: 'entradas', workouts: 'entrenos', classes: 'clases' }
const PODIUM = [
  { place: 2, height: 'h-24', tone: 'from-[#F1F4F8] to-[#7C8798]', ring: 'ring-[#C9D1DC]' },
  { place: 1, height: 'h-32', tone: 'from-[#FFE48A] to-[#B9820F]', ring: 'ring-[#F5C84C]' },
  { place: 3, height: 'h-[72px]', tone: 'from-[#E8A86A] to-[#7A4219]', ring: 'ring-[#E8A86A]' },
]

function Podium({ rows, metric, link }) {
  const byPlace = (n) => rows[n - 1]
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-5">
      {PODIUM.map((p) => {
        const r = byPlace(p.place)
        if (!r) return <div key={p.place} />
        const name = (
          <>
            <Avatar name={r.name} initials={r.initials} size={p.place === 1 ? 'lg' : 'md'} className={cx('mx-auto ring-4', p.ring)} />
            <p className={cx('mt-3 truncate text-sm font-semibold', r.is_me ? 'text-brand' : 'text-white')}>{r.is_me ? 'Tú' : r.name}</p>
            <p className="num text-xs text-ink-400">{number(r.value)} {UNIT[metric]}</p>
          </>
        )
        return (
          <div key={p.place} className="text-center">
            {link && r.member_id ? <Link to={`/socios/${r.member_id}`} className="block hover:opacity-90">{name}</Link> : name}
            <div className={cx('mt-3 flex items-start justify-center rounded-t-2xl bg-gradient-to-b pt-2', p.height, p.tone)}>
              <span className="font-display text-4xl font-bold text-ink-950/80">{p.place}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Ranking() {
  const { isStaff } = useRole()
  const [metric, setMetric] = useState('points')
  const [period, setPeriod] = useState('month')
  const { data, loading, reload } = useApi('/ranking/', { metric, period })
  const { data: mine, setData: setMine } = useApi(isStaff ? null : '/achievements/')
  const toggleVisible = async (v) => {
    try {
      const { data: d } = await api.put('/achievements/', { show_in_ranking: v })
      setMine({ ...mine, show_in_ranking: d.show_in_ranking }); reload()
      toast.success(v ? 'Vuelves a aparecer en el ranking' : 'Ya no apareces en el ranking')
    } catch (e) { toast.error(errorMessage(e)) }
  }
  const rows = data?.results || []
  return (
    <div>
      <PageHeader title="Ranking" subtitle={isStaff ? 'Los socios más constantes. Úsalo para premiar y motivar.' : `Suma ${data?.points.visit ?? 10} puntos por entrada, ${data?.points.workout ?? 15} por entreno, ${data?.points.class ?? 10} por clase y ${data?.points.achievement ?? 50} por medalla.`} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Tabs value={metric} onChange={setMetric} tabs={Object.entries(data?.metrics || { points: 'Puntos', visits: 'Entradas', workouts: 'Entrenos', classes: 'Clases' }).map(([value, label]) => ({ value, label }))} />
        <Tabs value={period} onChange={setPeriod} tabs={Object.entries(data?.periods || { month: 'Este mes', year: 'Este año', all: 'Siempre' }).map(([value, label]) => ({ value, label }))} />
      </div>
      {loading && !data ? <Skeleton className="h-80" /> : rows.length ? (
        <>
          <Card className="mb-5 overflow-hidden pb-0 pt-8" pad={false}><div className="px-4 sm:px-8"><Podium rows={rows} metric={metric} link={isStaff} /></div></Card>
          {data.me && data.me.position > 3 && (
            <div className="mb-4 flex items-center gap-4 rounded-card bg-brand/10 px-5 py-4 ring-1 ring-brand/30">
              <span className="kpi text-3xl text-brand">#{data.me.position}</span>
              <p className="flex-1 text-sm text-ink-200">Vas en el puesto {data.me.position} de {data.total} con <span className="font-semibold text-white">{number(data.me.value)} {UNIT[metric]}</span>.{rows[data.me.position - 2] ? ` Te faltan ${number(rows[data.me.position - 2].value - data.me.value + 1)} para pasar al siguiente.` : ''}</p>
            </div>
          )}
          <Card pad={false}>
            <ol className="divide-y divide-white/[0.05]">
              {rows.slice(3).map((r) => (
                <li key={`${r.position}-${r.name}`} className={cx('flex items-center gap-4 px-5 py-3', r.is_me && 'bg-brand/[0.07]')}>
                  <span className="num w-8 text-center text-lg text-ink-400">{r.position}</span>
                  <Avatar name={r.name} initials={r.initials} size="sm" />
                  <div className="min-w-0 flex-1">
                    {isStaff && r.member_id ? <Link to={`/socios/${r.member_id}`} className="truncate text-sm font-semibold text-white hover:underline">{r.name}</Link>
                      : <p className={cx('truncate text-sm font-semibold', r.is_me ? 'text-brand' : 'text-white')}>{r.is_me ? `${r.name} (tú)` : r.name}</p>}
                    <p className="truncate text-xs text-ink-500">{r.visits} entradas · {r.workouts} entrenos · {r.classes} clases{isStaff && r.branch ? ` · ${r.branch}` : ''}</p>
                  </div>
                  <span className="num text-right text-lg text-white">{number(r.value)}<span className="ml-1 text-xs text-ink-500">{UNIT[metric]}</span></span>
                </li>
              ))}
            </ol>
          </Card>
        </>
      ) : <Empty icon={Trophy} title="Todavía no hay movimiento en este periodo" text="Las entradas, entrenos y clases empiezan a sumar desde ya." />}
      {!isStaff && mine && (
        <Card className="mt-6">
          <Toggle checked={mine.show_in_ranking} onChange={toggleVisible} label="Aparecer en el ranking" description="Los demás socios ven tu nombre y la inicial de tu apellido. Si lo apagas, sigues sumando medallas en privado." />
          {data?.hidden && <p className="mt-3 flex items-center gap-2 text-xs text-ink-500"><EyeOff className="h-3.5 w-3.5" />Ahora mismo no apareces en el ranking.</p>}
        </Card>
      )}
    </div>
  )
}
