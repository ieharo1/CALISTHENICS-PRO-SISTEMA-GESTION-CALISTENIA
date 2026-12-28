import { cx } from '../lib/format'

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 64 64" className={cx('h-9 w-9', className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#16161A" stroke="#2A2A31" />
      <g fill="rgb(var(--brand))">
        <rect x="10" y="22" width="6" height="20" rx="2" />
        <rect x="18" y="17" width="6" height="30" rx="2" />
        <rect x="40" y="17" width="6" height="30" rx="2" />
        <rect x="48" y="22" width="6" height="20" rx="2" />
        <rect x="24" y="29" width="16" height="6" rx="2" />
      </g>
    </svg>
  )
}

export default function Logo({ className, sub }) {
  return (
    <span className={cx('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="leading-tight">
        <span className="block font-display text-[17px] font-bold tracking-tight text-white">
          Calisthenics<span className="text-brand">Pro</span>
        </span>
        {sub && <span className="block text-[11px] text-ink-400">{sub}</span>}
      </span>
    </span>
  )
}
