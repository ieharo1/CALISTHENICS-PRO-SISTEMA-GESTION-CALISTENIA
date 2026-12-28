import toast from 'react-hot-toast'
import { Copy, ExternalLink, Handshake, MapPin, Phone } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { Card, Empty, PageHeader, Skeleton } from '../../components/ui'

const TIER = { gold: 'from-amber-200 to-amber-500 text-ink-950', silver: 'from-slate-200 to-slate-400 text-ink-950', bronze: 'from-orange-300 to-orange-700 text-white' }

export default function Sponsors() {
  const { data } = useApi('/sponsors/')
  return (
    <div className="space-y-5">
      <PageHeader title="Auspiciantes" subtitle="Marcas que apoyan al gimnasio y beneficios para ti." />
      {!data ? <Skeleton className="h-72" /> : data.results.length === 0 ? <Empty icon={Handshake} title="Aún no hay auspiciantes" /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.results.map((s) => (
            <Card key={s.id} className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl font-display text-2xl font-bold text-white" style={{ background: s.color }}>{s.initials}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-2xl font-bold leading-tight text-white">{s.name}</p>
                  <p className="text-sm text-ink-400">{s.category}</p>
                </div>
                <span className={`rounded-full bg-gradient-to-br px-2.5 py-0.5 text-[11px] font-bold ${TIER[s.tier]}`}>{s.tier_display}</span>
              </div>
              {s.description && <p className="text-sm text-ink-300">{s.description}</p>}
              {s.benefit && <div className="rounded-xl bg-white/[0.04] p-3 text-sm font-semibold text-white">{s.benefit}</div>}
              <div className="mt-auto flex flex-wrap items-center gap-3 text-xs text-ink-400">
                {s.promo_code && <button onClick={() => navigator.clipboard?.writeText(s.promo_code).then(() => toast.success('Código copiado'))} className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1.5 font-mono font-bold text-white"><Copy className="h-3 w-3" />{s.promo_code}</button>}
                {s.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{s.phone}</span>}
                {s.address && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{s.address}</span>}
                {s.website && <a href={s.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand hover:underline"><ExternalLink className="h-3 w-3" />Sitio web</a>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
