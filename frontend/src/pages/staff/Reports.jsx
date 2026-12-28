import { useState } from 'react'
import toast from 'react-hot-toast'
import { Download } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, money, number, PAY_METHODS, shortDate } from '../../lib/format'
import { useBranch, useCan, useMembership } from '../../store/session'
import { Button, Card, CardHeader, Empty, Field, Input, PageHeader, Skeleton } from '../../components/ui'
import { BarsChart, TrendChart } from '../../components/charts'

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const RANGES = [
  ['Esta semana', () => { const t = new Date(); const s = new Date(t); s.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return [s, t] }],
  ['Este mes', () => { const t = new Date(); return [new Date(t.getFullYear(), t.getMonth(), 1), t] }],
  ['Mes pasado', () => { const t = new Date(); return [new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0)] }],
  ['Últimos 90 días', () => { const t = new Date(); const s = new Date(t); s.setDate(t.getDate() - 89); return [s, t] }],
]

function Bars({ rows, label, value, format }) {
  const max = Math.max(1, ...rows.map((r) => r[value]))
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r[label]}>
          <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate text-ink-300">{r[label]}</span><span className="num text-lg leading-none text-white">{format ? format(r[value]) : r[value]}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-brand" style={{ width: `${(r[value] / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export default function Reports() {
  const can = useCan()
  const { branch } = useBranch()
  const currency = useMembership()?.gym.currency
  const [range, setRange] = useState(() => RANGES[1][1]().map(iso))
  const [preset, setPreset] = useState('Este mes')
  const { data, loading } = useApi('/gym/reports/', { from: range[0], to: range[1] })

  const download = async (kind) => {
    try {
      const res = await api.get('/gym/reports/export/', { params: { kind, from: range[0], to: range[1] }, responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `${kind}-${range[0]}-${range[1]}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Reportes" subtitle={`${branch ? branch.name : 'Todas las sedes'}, del ${shortDate(range[0])} al ${shortDate(range[1])}.`}
        actions={<>
          <Button variant="secondary" icon={Download} onClick={() => download('checkins')}>Entradas</Button>
          <Button variant="secondary" icon={Download} onClick={() => download('subscriptions')}>Membresías</Button>
          {can('revenue.view') && <Button variant="secondary" icon={Download} onClick={() => download('payments')}>Pagos</Button>}
        </>} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {RANGES.map(([label, fn]) => (
            <button key={label} onClick={() => { setPreset(label); setRange(fn().map(iso)) }} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition', preset === label ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white')}>{label}</button>
          ))}
        </div>
        <div className="flex gap-3 lg:ml-auto">
          <Field label="Desde"><Input type="date" value={range[0]} onChange={(e) => { setPreset(''); setRange([e.target.value, range[1]]) }} /></Field>
          <Field label="Hasta"><Input type="date" value={range[1]} onChange={(e) => { setPreset(''); setRange([range[0], e.target.value]) }} /></Field>
        </div>
      </div>

      {loading && !data ? <Skeleton className="h-96" /> : data ? (
        <>
          <section className="card grid grid-cols-2 overflow-hidden lg:grid-cols-4">
            {[
              can('revenue.view') && data.revenue ? ['Ingresos', money(data.revenue.total, currency), `${data.revenue.count} pagos`] : ['Socios nuevos', data.members.new, 'en el periodo'],
              ['Entradas', number(data.attendance.total), `${data.attendance.unique} personas distintas`],
              ['Promedio diario', data.attendance.daily_avg, 'entradas por día'],
              ['Membresías vendidas', data.members.subscriptions_sold, `${data.members.renewals} renovaciones`],
            ].map(([label, value, hint], i) => (
              <div key={label} className={cx('p-5 sm:p-6', i % 2 === 1 && 'border-l border-white/[0.06]', i >= 2 && 'border-t border-white/[0.06] lg:border-t-0', i === 2 && 'lg:border-l')}>
                <p className="text-[13px] font-medium text-ink-400">{label}</p>
                <p className="kpi mt-3 text-[34px] sm:text-[42px]">{value}</p>
                <p className="mt-2 text-xs text-ink-400">{hint}</p>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {data.revenue && (
              <Card className="xl:col-span-2">
                <CardHeader title="Ingresos por día" subtitle={data.store ? `Más ${money(data.store.total, currency)} de la tienda en ${data.store.orders} ventas` : 'Pagos de membresías registrados'} />
                <BarsChart data={data.revenue.series} x="date" y="total" height={260} xFormatter={shortDate} formatter={(v) => money(v, currency)} />
              </Card>
            )}
            <Card className={data.revenue ? '' : 'xl:col-span-3'}>
              <CardHeader title="Entradas por día" />
              <TrendChart data={data.attendance.series} y="count" height={260} domain={[0, 'auto']} formatter={(v) => `${v} entradas`} />
            </Card>
            {data.revenue && (
              <>
                <Card>
                  <CardHeader title="Por forma de pago" />
                  {data.revenue.by_method.length ? <Bars rows={data.revenue.by_method.map((r) => ({ ...r, method: PAY_METHODS[r.method] || r.method }))} label="method" value="total" format={(v) => money(v, currency)} /> : <p className="text-sm text-ink-400">Sin pagos en estas fechas.</p>}
                </Card>
                <Card>
                  <CardHeader title="Por plan" />
                  {data.revenue.by_plan.length ? <Bars rows={data.revenue.by_plan} label="plan" value="total" format={(v) => money(v, currency)} /> : <p className="text-sm text-ink-400">Sin pagos en estas fechas.</p>}
                </Card>
                <Card>
                  <CardHeader title="Por sede" />
                  {data.revenue.by_branch.length ? <Bars rows={data.revenue.by_branch} label="branch" value="total" format={(v) => money(v, currency)} /> : <p className="text-sm text-ink-400">Sin pagos en estas fechas.</p>}
                </Card>
              </>
            )}
            <Card>
              <CardHeader title="Entradas por sede" subtitle={data.attendance.forced ? `${data.attendance.forced} pasaron sin membresía vigente` : null} />
              {data.attendance.by_branch.length ? <Bars rows={data.attendance.by_branch.map((r) => ({ name: r.branch__name || 'Sin sede', n: r.n }))} label="name" value="n" /> : <p className="text-sm text-ink-400">Sin entradas en estas fechas.</p>}
            </Card>
            <Card className="xl:col-span-2">
              <CardHeader title="Clases más reservadas" />
              {data.classes.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs font-medium text-ink-500"><tr><th className="pb-2 font-medium">Clase</th><th className="pb-2 text-right font-medium">Reservas</th><th className="pb-2 text-right font-medium">Asistieron</th><th className="pb-2 text-right font-medium">Asistencia</th></tr></thead>
                    <tbody>
                      {data.classes.map((c) => (
                        <tr key={c.name} className="table-row">
                          <td className="py-2.5 font-medium text-white">{c.name}</td>
                          <td className="num py-2.5 text-right text-lg text-ink-100">{c.bookings}</td>
                          <td className="num py-2.5 text-right text-lg text-ink-100">{c.attended}</td>
                          <td className="py-2.5 text-right text-ink-300">{c.bookings ? Math.round((c.attended / c.bookings) * 100) : 0}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-ink-400">Sin reservas en estas fechas.</p>}
            </Card>
          </div>
        </>
      ) : <Empty title="No se pudo cargar el reporte" />}
    </div>
  )
}
