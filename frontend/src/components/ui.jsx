import { forwardRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Search, X } from 'lucide-react'
import { cx } from '../lib/format'

const BTN = {
  primary: 'bg-brand text-white hover:brightness-110 shadow-glow',
  secondary: 'bg-white/[0.06] text-ink-100 hover:bg-white/[0.1] border border-white/[0.08]',
  ghost: 'text-ink-300 hover:bg-white/[0.06] hover:text-white',
  danger: 'bg-red-500/12 text-red-300 hover:bg-red-500/20 border border-red-500/25',
  success: 'bg-emerald-500 text-white hover:bg-emerald-400',
  light: 'bg-white text-ink-950 hover:bg-ink-100',
}
const SIZES = { sm: 'h-8 px-3 text-xs gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-6 text-[15px] gap-2', xl: 'h-14 px-7 text-base gap-2.5' }

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading, icon: Icon, className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-xl font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50',
        BTN[variant],
        SIZES[size],
        className,
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </button>
  )
})

export function IconButton({ icon: Icon, label, className, ...props }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx('grid h-9 w-9 place-items-center rounded-xl text-ink-400 transition hover:bg-white/[0.06] hover:text-white', className)}
      {...props}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  )
}

export function Card({ className, children, pad = true, ...props }) {
  return (
    <div className={cx('card', pad && 'card-pad', className)} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, action, icon: Icon }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-white">
          {Icon && <Icon className="h-4 w-4 shrink-0 text-brand" />}
          {title}
        </h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-ink-400">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-sm font-medium text-ink-400 first-letter:uppercase">{eyebrow}</p>}
        <h1 className="font-display text-[34px] font-bold leading-[0.95] tracking-tight text-white sm:text-[44px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] text-ink-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Field({ label, hint, error, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-red-400">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-500">{hint}</span> : null}
    </label>
  )
}

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cx('input', className)} {...props} />
})

export function Textarea({ className, ...props }) {
  return <textarea className={cx('input min-h-[88px] resize-y', className)} {...props} />
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cx('input appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a1a1aa' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
      {...props}>
      {children}
    </select>
  )
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-start justify-between gap-4 text-left">
      <span>
        <span className="block text-sm font-medium text-ink-100">{label}</span>
        {description && <span className="block text-xs text-ink-400">{description}</span>}
      </span>
      <span className={cx('relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand' : 'bg-ink-600')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  )
}

const TONES = {
  gray: 'bg-white/[0.07] text-ink-300',
  green: 'bg-emerald-500/15 text-emerald-300',
  amber: 'bg-amber-500/15 text-amber-300',
  red: 'bg-red-500/15 text-red-300',
  blue: 'bg-sky-500/15 text-sky-300',
  purple: 'bg-violet-500/15 text-violet-300',
  brand: 'bg-brand/15 text-brand',
}

export function Badge({ tone = 'gray', children, dot, className }) {
  return (
    <span className={cx('chip', TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function Avatar({ name = '', initials, src, size = 'md', className }) {
  const sizes = { xs: 'h-7 w-7 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg', xl: 'h-20 w-20 text-2xl' }
  const text = initials || name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360
  if (src) return <img src={src} alt={name} className={cx('rounded-full object-cover', sizes[size], className)} />
  return (
    <span
      className={cx('grid shrink-0 place-items-center rounded-full font-semibold text-white', sizes[size], className)}
      style={{ background: `linear-gradient(135deg, hsl(${hash} 55% 45%), hsl(${(hash + 40) % 360} 60% 35%))` }}
    >
      {text}
    </span>
  )
}

export function Spinner({ className }) {
  return <Loader2 className={cx('h-5 w-5 animate-spin text-brand', className)} />
}

export function PageLoader() {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <Spinner className="h-7 w-7" />
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-xl bg-white/[0.05]', className)} />
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="bg-tread flex flex-col items-center justify-center rounded-card border border-white/[0.06] px-6 py-12 text-center">
      {Icon && (
        <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-ink-800 text-ink-300">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <p className="font-semibold text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-400">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

const STAT_TONE = { brand: 'bg-brand', green: 'bg-emerald-400', amber: 'bg-amber-400', red: 'bg-red-400', blue: 'bg-sky-400', purple: 'bg-violet-400' }

export function Stat({ label, value, hint, icon: Icon, tone = 'brand', trend }) {
  return (
    <Card className="relative overflow-hidden">
      <span className={cx('absolute left-0 top-6 h-8 w-1 rounded-r-full', STAT_TONE[tone])} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium text-ink-400">{label}</p>
        {Icon && <Icon className="h-[18px] w-[18px] text-ink-500" />}
      </div>
      <p className="kpi mt-3">{value}</p>
      {(hint || trend) && (
        <p className="mt-2 text-xs text-ink-400">
          {trend && <span className={cx('mr-1 font-semibold', trend.startsWith('-') ? 'text-red-300' : 'text-emerald-300')}>{trend}</span>}
          {hint}
        </p>
      )}
    </Card>
  )
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])
  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={cx('relative max-h-[92vh] w-full animate-fade-up overflow-hidden rounded-t-hero border border-white/[0.08] bg-ink-900 shadow-2xl sm:rounded-hero', widths[size])}>
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight text-white">{title}</h2>
            {subtitle && <p className="text-sm text-ink-400">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Cerrar" onClick={onClose} />
        </div>
        <div className="max-h-[calc(92vh-140px)] overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-white/[0.06] bg-ink-900 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function SearchBox({ value, onChange, placeholder = 'Buscar…', className }) {
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
      <input className="input pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('no-scrollbar inline-flex max-w-full overflow-x-auto rounded-xl bg-white/[0.05] p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            'shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold transition',
            value === t.value ? 'bg-ink-100 text-ink-950' : 'text-ink-400 hover:text-white',
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cx('ml-1.5 text-xs', value === t.value ? 'text-ink-600' : 'text-ink-500')}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Progress({ value, max = 100, className, tone = 'brand' }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100))
  const colors = { brand: 'bg-brand', green: 'bg-emerald-400', amber: 'bg-amber-400', red: 'bg-red-400', blue: 'bg-sky-400', gray: 'bg-ink-500' }
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-white/[0.07]', className)}>
      <div className={cx('h-full rounded-full transition-all', colors[tone])} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Pagination({ page, count, pageSize = 20, onChange }) {
  const pages = Math.max(1, Math.ceil((count || 0) / pageSize))
  if (pages <= 1) return null
  return (
    <div className="flex items-center justify-between pt-4 text-sm text-ink-400">
      <span>
        Página {page} de {pages} · {count} en total
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Anterior
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Siguiente
        </Button>
      </div>
    </div>
  )
}

export function ConfirmModal({ open, onClose, onConfirm, title, text, confirmLabel = 'Confirmar', danger, loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </>}>
      <p className="text-sm text-ink-300">{text}</p>
    </Modal>
  )
}
