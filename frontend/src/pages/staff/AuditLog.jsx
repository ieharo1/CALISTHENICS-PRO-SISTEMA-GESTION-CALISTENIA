import { useState } from 'react'
import { History } from 'lucide-react'
import { useApi, useDebounced } from '../../lib/useApi'
import { cx, timeAgo } from '../../lib/format'
import { Avatar, Card, Empty, PageHeader, Pagination, SearchBox, Skeleton } from '../../components/ui'

const GROUPS = [
  ['', 'Todo'], ['member', 'Socios'], ['subscription', 'Membresías'], ['payment', 'Pagos'], ['checkin', 'Entradas'],
  ['plan', 'Planes'], ['class', 'Clases'], ['nutrition', 'Nutrición'], ['branch', 'Sedes'], ['settings', 'Ajustes'], ['permissions', 'Permisos'],
  ['order', 'Tienda'], ['invoice', 'Facturas'],
]
const TONE = { checkin: 'bg-amber-400', payment: 'bg-emerald-400', subscription: 'bg-emerald-400', member: 'bg-sky-400', permissions: 'bg-red-400', settings: 'bg-red-400' }

function fmtValue(v) {
  if (v === null || v === undefined || v === '') return 'vacío'
  if (Array.isArray(v)) return v.join(', ') || 'nada'
  if (typeof v === 'boolean') return v ? 'sí' : 'no'
  return String(v)
}

export default function AuditLog() {
  const [group, setGroup] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search)
  const { data, loading } = useApi('/gym/audit/', { action: group, search: q, page })
  return (
    <div>
      <PageHeader title="Historial de cambios" subtitle="Quién hizo qué y cuándo: ventas, pagos, entradas forzadas, cambios de fichas, permisos y ajustes." />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          {GROUPS.map(([k, v]) => (
            <button key={k} onClick={() => { setGroup(k); setPage(1) }} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition', group === k ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white')}>{v}</button>
          ))}
        </div>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1) }} className="lg:ml-auto lg:w-72" placeholder="Buscar en el historial" />
      </div>
      {loading && !data ? <Skeleton className="h-96" /> : data?.results.length ? (
        <Card pad={false}>
          <ul>
            {data.results.map((l) => (
              <li key={l.id} className="flex gap-4 border-b border-white/[0.05] px-5 py-4 last:border-0">
                {l.actor ? <Avatar name={l.actor.name} initials={l.actor.initials} size="sm" /> : <span className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.06] text-ink-400"><History className="h-4 w-4" /></span>}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white"><span className="font-semibold">{l.actor?.name || 'Sistema'}</span> <span className="text-ink-300">{l.summary.charAt(0).toLowerCase() + l.summary.slice(1)}</span></p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-500">
                    <span className={cx('h-1.5 w-1.5 rounded-full', TONE[l.action.split('.')[0]] || 'bg-ink-500')} />
                    {timeAgo(l.created_at)}{l.branch && ` · ${l.branch}`}
                  </p>
                  {Object.keys(l.changes || {}).length > 0 && (
                    <ul className="mt-2 space-y-1 rounded-xl bg-white/[0.03] px-3 py-2 text-xs">
                      {Object.entries(l.changes).slice(0, 6).map(([k, v]) => (
                        <li key={k} className="text-ink-400">
                          <span className="font-medium text-ink-300">{k}</span>{' '}
                          {Array.isArray(v) && v.length === 2 ? <>de <span className="text-ink-200">{fmtValue(v[0])}</span> a <span className="text-ink-200">{fmtValue(v[1])}</span></>
                            : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a}: ${fmtValue(b)}`).join(' · ') : fmtValue(v)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="px-5 pb-4"><Pagination page={page} count={data.count} onChange={setPage} /></div>
        </Card>
      ) : <Empty icon={History} title="Sin cambios registrados" text="Aquí aparecerá cada venta, pago y cambio importante." />}
    </div>
  )
}
