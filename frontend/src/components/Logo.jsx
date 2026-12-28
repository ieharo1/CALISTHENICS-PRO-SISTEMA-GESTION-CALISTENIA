import { cx } from '../lib/format'

// Marca: una barra de dominadas vista de frente, en el color del gimnasio
export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 64 64" className={cx('h-9 w-9', className)} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="rgb(var(--brand))" />
      <path d="M11 17h42" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M22 17l5 19M42 17l-5 19" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="32" cy="27" r="5.5" fill="#fff" />
      <path d="M32 36v14" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
    </svg>
  )
}

export default function Logo({ className, sub }) {
  return (
    <span className={cx('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="leading-none">
        <span className="block font-display text-[22px] font-bold tracking-tight text-white">
          Calisthenics Pro
        </span>
        {sub && <span className="mt-1 block text-[11px] text-ink-400">{sub}</span>}
      </span>
    </span>
  )
}
