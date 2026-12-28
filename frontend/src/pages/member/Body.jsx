import { useState } from 'react'
import toast from 'react-hot-toast'
import api, { errorMessage } from '../../lib/api'
import BmiGauge from '../../components/BmiGauge'
import { Activity, Plus, Ruler, Scale, Target } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { date, kg, signed } from '../../lib/format'
import { Button, Card, CardHeader, Empty, Input, PageHeader, Stat, Tabs } from '../../components/ui'
import { TrendChart } from '../../components/charts'
import MeasurementForm from '../../components/MeasurementForm'

export default function Body() {
  const [range, setRange] = useState(90)
  const { data: summary, reload } = useApi('/measurements/summary/', { days: range })
  const { data: list, reload: reloadList } = useApi('/measurements/', { page_size: 30 })
  const [adding, setAdding] = useState(null)
  const refresh = () => { reload(); reloadList() }
  const [height, setHeight] = useState('')
  const saveHeight = async () => {
    try {
      await api.patch('/gym/me/', { height_cm: height })
      toast.success('Estatura guardada')
      reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Peso, medidas e IMC" subtitle="Registra tu peso seguido para ver la tendencia real."
        actions={<><Button icon={Plus} onClick={() => setAdding('simple')}>Registrar peso</Button><Button variant="secondary" icon={Ruler} onClick={() => setAdding('full')}>Medidas</Button></>} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Peso actual" value={summary?.current ? kg(summary.current) : '—'} icon={Scale} hint={summary?.date && `al ${date(summary.date)}`} />
        <Stat label="Cambio en 30 días" value={summary ? signed(summary.change_30d, ' kg') : '—'} icon={Scale} tone={summary?.change_30d <= 0 ? 'green' : 'amber'} />
        <Stat label="Meta" value={summary?.goal ? kg(summary.goal) : 'Sin meta'} icon={Target} tone="amber" hint={summary?.to_goal != null ? (summary.to_goal > 0 ? `faltan ${kg(summary.to_goal)}` : '¡meta lograda!') : 'Defínela en tu perfil'} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Índice de masa corporal" subtitle={summary?.height_cm ? `Con tu estatura de ${summary.height_cm} cm` : 'Necesitamos tu estatura para calcularlo'} icon={Activity} />
          {summary?.bmi ? <BmiGauge value={summary.bmi} category={summary.bmi_category} /> : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="block"><span className="label">Estatura (cm)</span><Input type="number" min="100" max="230" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="Ej. 168" className="w-40" /></label>
              <Button onClick={saveHeight} disabled={!height}>Calcular IMC</Button>
            </div>
          )}
          <p className="mt-4 text-xs text-ink-500">El IMC es una referencia general. En personas con mucha masa muscular puede marcar de más; tu entrenador lo mira junto con tu grasa corporal y tus medidas.</p>
        </Card>
        <Card>
          <CardHeader title="Composición" />
          <dl className="grid grid-cols-2 gap-3">
            {[['Grasa', summary?.body_fat, '%'], ['Masa muscular', summary?.muscle_mass, 'kg'], ['Cintura', summary?.waist, 'cm'], ['Cintura/cadera', summary?.waist_hip, '']].map(([l, v, u]) => (
              <div key={l} className="rounded-2xl bg-white/[0.04] p-3"><dt className="text-xs text-ink-400">{l}</dt><dd className="num mt-1 text-[26px] leading-none text-white">{v ?? '—'}{v != null && u && <span className="text-sm text-ink-400"> {u}</span>}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
      <Card>
        <CardHeader title="Evolución" icon={Scale} action={<Tabs value={range} onChange={setRange} tabs={[{ value: 30, label: '1M' }, { value: 90, label: '3M' }, { value: 365, label: '1A' }, { value: 3650, label: 'Todo' }]} />} />
        {summary?.series.length ? <TrendChart data={summary.series} y="weight" goal={summary.goal} height={280} formatter={(v) => kg(v)} /> : <Empty icon={Scale} title="Sin registros en este periodo" />}
      </Card>
      <Card>
        <CardHeader title="Registros" icon={Ruler} />
        {list?.results.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs font-medium text-ink-500"><tr><th className="pb-2 font-medium">Fecha</th><th className="pb-2 font-medium">Peso</th><th className="pb-2 font-medium">IMC</th><th className="pb-2 font-medium">Grasa</th><th className="pb-2 font-medium">Cintura</th><th className="hidden pb-2 font-medium sm:table-cell">Notas</th></tr></thead>
              <tbody>
                {list.results.map((m) => (
                  <tr key={m.id} className="table-row"><td className="py-2.5 text-ink-300">{date(m.date)}</td><td className="py-2.5 font-semibold text-white">{m.weight_kg ? kg(m.weight_kg) : '—'}</td><td className="py-2.5 text-ink-300">{m.bmi ?? '—'}</td><td className="py-2.5 text-ink-300">{m.body_fat_pct ? `${m.body_fat_pct}%` : '—'}</td><td className="py-2.5 text-ink-300">{m.waist_cm ? `${m.waist_cm} cm` : '—'}</td><td className="hidden py-2.5 text-ink-500 sm:table-cell">{m.notes}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-ink-400">Aún no hay registros.</p>}
      </Card>
      {adding && <MeasurementForm open simple={adding === 'simple'} onClose={() => setAdding(null)} onSaved={refresh} />}
    </div>
  )
}
