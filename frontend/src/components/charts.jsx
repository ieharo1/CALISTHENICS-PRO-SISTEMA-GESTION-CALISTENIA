import { useEffect, useRef } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cx, parseDate, shortDate } from '../lib/format'

const AXIS = { stroke: '#52525b', fontSize: 11, tickLine: false, axisLine: false }
const compact = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })}k` : Number(v).toLocaleString('es-EC', { maximumFractionDigits: 1 }))

function TooltipBox({ active, payload, label, formatter, labelFormatter }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900/95 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 text-ink-400">{labelFormatter ? labelFormatter(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="font-semibold text-white">
          {formatter ? formatter(p.value, p.name) : p.value}
        </p>
      ))}
    </div>
  )
}

export function TrendChart({ data, x = 'date', y, height = 200, goal, formatter, xFormatter = shortDate, domain }) {
  const id = `g-${y}`
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--brand))" stopOpacity={0.4} />
            <stop offset="100%" stopColor="rgb(var(--brand))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#27272a" strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey={x} tickFormatter={xFormatter} minTickGap={24} {...AXIS} />
        <YAxis domain={domain || ['auto', 'auto']} width={44} tickFormatter={compact} {...AXIS} />
        <Tooltip content={<TooltipBox formatter={formatter} labelFormatter={xFormatter} />} cursor={{ stroke: '#3f3f46' }} />
        {goal != null && <ReferenceLine y={goal} stroke="#eab308" strokeDasharray="5 5" label={{ value: 'Meta', fill: '#eab308', fontSize: 11, position: 'insideTopRight' }} />}
        <Area type="monotone" dataKey={y} stroke="rgb(var(--brand))" strokeWidth={2.5} fill={`url(#${id})`} dot={false} activeDot={{ r: 4 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function BarsChart({ data, x, y, height = 200, formatter, xFormatter, color = 'rgb(var(--brand))', highlightLast }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#27272a" strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey={x} tickFormatter={xFormatter} minTickGap={8} {...AXIS} />
        <YAxis width={44} allowDecimals={false} tickFormatter={compact} {...AXIS} />
        <Tooltip content={<TooltipBox formatter={formatter} labelFormatter={xFormatter} />} cursor={{ fill: 'rgba(255,255,255,.04)' }} />
        <Bar dataKey={y} radius={[6, 6, 2, 2]} maxBarSize={36}>
          {data.map((_, i) => (
            <Cell key={i} fill={color} fillOpacity={highlightLast && i !== data.length - 1 ? 0.45 : 1} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function Donut({ data, height = 180, nameKey = 'name', valueKey = 'value' }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="90%" paddingAngle={3} stroke="none">
          {data.map((d, i) => (
            <Cell key={i} fill={d.color || ['#F97316', '#22C55E', '#A855F7', '#06B6D4', '#EAB308'][i % 5]} />
          ))}
        </Pie>
        <Tooltip content={<TooltipBox formatter={(v, n) => `${n}: ${v}`} />} />
      </PieChart>
    </ResponsiveContainer>
  )
}

/** Mapa de actividad del último año, una columna por semana. */
export function Heatmap({ days, valueKey = 'count', className }) {
  const box = useRef(null)
  useEffect(() => {
    // en pantallas angostas se muestra primero lo más reciente
    if (box.current) box.current.scrollLeft = box.current.scrollWidth
  }, [days])
  if (!days?.length) return null
  const first = parseDate(days[0].date)
  const offset = (first.getDay() + 6) % 7 // lunes = 0
  const cells = [...Array(offset).fill(null), ...days]
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  const max = Math.max(1, ...days.map((d) => d[valueKey]))
  const level = (v) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)))
  const shades = ['bg-ink-800', 'bg-brand/30', 'bg-brand/55', 'bg-brand/80', 'bg-brand']
  const months = []
  weeks.forEach((w, i) => {
    const d = w.find(Boolean)
    if (!d) return
    const dt = parseDate(d.date)
    if (dt.getDate() <= 7) months.push({ i, label: dt.toLocaleDateString('es-EC', { month: 'short' }).replace('.', '') })
  })
  return (
    <div ref={box} className={cx('overflow-x-auto', className)}>
      <div className="inline-flex flex-col gap-1">
        <div className="relative h-4 text-[10px] text-ink-500">
          {months.map((m) => (
            <span key={m.i} className="absolute" style={{ left: m.i * 14 }}>
              {m.label}
            </span>
          ))}
        </div>
        <div className="flex gap-[3px]">
          {weeks.map((w, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {Array.from({ length: 7 }).map((_, j) => {
                const d = w[j]
                return (
                  <div
                    key={j}
                    title={d ? `${shortDate(d.date)}: ${d[valueKey]} entreno${d[valueKey] === 1 ? '' : 's'}` : ''}
                    className={cx('h-[11px] w-[11px] rounded-[3px]', d ? shades[level(d[valueKey])] : 'bg-transparent')}
                  />
                )
              })}
            </div>
          ))}
        </div>
        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-ink-500">
          Menos {shades.map((s) => <span key={s} className={cx('h-[10px] w-[10px] rounded-[3px]', s)} />)} Más
        </div>
      </div>
    </div>
  )
}
