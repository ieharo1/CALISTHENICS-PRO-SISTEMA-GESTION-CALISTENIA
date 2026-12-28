import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, CornerDownLeft, Dumbbell, FileText, ListChecks, Magnet, Search, ShoppingBag, User } from 'lucide-react'
import api from '../lib/api'
import { useDebounced } from '../lib/useApi'
import { cx } from '../lib/format'

const ICONS = { user: User, magnet: Magnet, 'shopping-bag': ShoppingBag, calendar: CalendarDays, 'list-checks': ListChecks, dumbbell: Dumbbell, 'file-text': FileText }
const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Buscador global: páginas del menú más socios, prospectos, productos, clases, rutinas, ejercicios y facturas. */
export default function CommandPalette({ open, onClose, pages }) {
  const navigate = useNavigate()
  const input = useRef(null)
  const [q, setQ] = useState('')
  const [remote, setRemote] = useState([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const term = useDebounced(q, 200)

  useEffect(() => {
    if (!open) return
    setQ(''); setRemote([]); setActive(0)
    setTimeout(() => input.current?.focus(), 30)
  }, [open])
  useEffect(() => {
    if (!open || term.trim().length < 2) { setRemote([]); return }
    let alive = true
    setLoading(true)
    api.get('/gym/search/', { params: { q: term.trim() } })
      .then(({ data }) => alive && setRemote(data.groups))
      .catch(() => alive && setRemote([]))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [term, open])

  const groups = useMemo(() => {
    const t = plain(q.trim())
    const matched = pages.filter((p) => !t || plain(p.label).includes(t)).slice(0, t ? 6 : 8)
      .map((p) => ({ title: p.label, subtitle: 'Ir a la página', to: p.to, Icon: p.icon }))
    const out = matched.length ? [{ key: 'pages', label: 'Páginas', items: matched }] : []
    return out.concat(remote.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, Icon: ICONS[i.icon] || Search })) })))
  }, [q, pages, remote])
  const flat = groups.flatMap((g) => g.items)
  useEffect(() => setActive(0), [groups.length, q])

  const go = (item) => { if (!item) return; onClose(); navigate(item.to) }
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, flat.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(flat[active]) }
    else if (e.key === 'Escape') onClose()
  }
  if (!open) return null
  let idx = -1
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Buscar" className="relative w-full max-w-xl animate-fade-up overflow-hidden rounded-hero border border-white/[0.08] bg-ink-900 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/[0.06] px-5">
          <Search className="h-5 w-5 shrink-0 text-ink-500" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Busca socios, productos, clases, páginas…" aria-label="Buscar"
            className="h-14 w-full bg-transparent text-[15px] text-white placeholder:text-ink-500 focus:outline-none" />
          <kbd className="hidden shrink-0 rounded-md border border-white/10 px-1.5 py-0.5 text-[11px] text-ink-500 sm:block">Esc</kbd>
        </div>
        <div className="thin-scroll max-h-[55vh] overflow-y-auto p-2">
          {groups.map((g) => (
            <div key={g.key} className="mb-1">
              <p className="px-3 pb-1 pt-2 text-xs font-medium text-ink-500">{g.label}</p>
              {g.items.map((item) => {
                idx += 1
                const i = idx
                const Icon = item.Icon
                return (
                  <button key={`${g.key}-${item.to}-${item.title}`} onMouseEnter={() => setActive(i)} onClick={() => go(item)}
                    className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left', active === i ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]')}>
                    <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-lg', active === i ? 'bg-brand/20 text-brand' : 'bg-white/[0.05] text-ink-400')}>
                      {item.initials ? <span className="text-xs font-bold">{item.initials}</span> : <Icon className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">{item.title}</span>
                      <span className="block truncate text-xs text-ink-500">{item.subtitle}</span>
                    </span>
                    {active === i && <CornerDownLeft className="h-4 w-4 shrink-0 text-ink-500" />}
                  </button>
                )
              })}
            </div>
          ))}
          {!flat.length && (
            <p className="px-3 py-10 text-center text-sm text-ink-500">{loading ? 'Buscando…' : q.trim().length < 2 ? 'Escribe al menos dos letras.' : `Nada coincide con «${q}».`}</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
