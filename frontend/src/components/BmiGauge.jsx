import { cx } from '../lib/format'

const ZONES = [
  { to: 18.5, label: 'Bajo', cls: 'bg-sky-400' },
  { to: 25, label: 'Saludable', cls: 'bg-emerald-400' },
  { to: 30, label: 'Sobrepeso', cls: 'bg-amber-400' },
  { to: 40, label: 'Obesidad', cls: 'bg-red-400' },
]
const MIN = 15
const MAX = 40
const TONE_TEXT = { green: 'text-emerald-300', amber: 'text-amber-300', red: 'text-red-300', blue: 'text-sky-300' }

/** IMC con las franjas de la OMS y un marcador en el valor. */
export default function BmiGauge({ value, category, className }) {
  const pos = Math.max(0, Math.min(100, ((value - MIN) / (MAX - MIN)) * 100))
  let start = MIN
  return (
    <div className={className}>
      <div className="flex items-end gap-3">
        <span className="kpi text-[56px]">{value}</span>
        <span className={cx('mb-2 text-sm font-semibold', TONE_TEXT[category?.tone])}>{category?.label}</span>
      </div>
      <div className="relative mt-4">
        <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full">
          {ZONES.map((z) => {
            const w = ((Math.min(z.to, MAX) - start) / (MAX - MIN)) * 100
            start = z.to
            return <span key={z.label} className={cx(z.cls, 'opacity-80')} style={{ width: `${w}%` }} />
          })}
        </div>
        <span className="absolute -top-1.5 h-[22px] w-[6px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_3px_#151A23]" style={{ left: `${pos}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-ink-500"><span>15</span><span>18,5</span><span>25</span><span>30</span><span>40</span></div>
    </div>
  )
}
