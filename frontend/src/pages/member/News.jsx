import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CalendarDays, Copy, Crown, Heart, MapPin, Megaphone, Pin, Tag, Users } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, date, time, timeAgo } from '../../lib/format'
import { Button, Card, Empty, PageHeader, Skeleton, Tabs } from '../../components/ui'

export function PostCard({ post, onChange }) {
  const [busy, setBusy] = useState(false)
  const like = async () => {
    try { const { data } = await api.post(`/posts/${post.id}/like/`); onChange({ ...post, liked: data.liked, likes: data.likes }) } catch (e) { toast.error(errorMessage(e)) }
  }
  const rsvp = async () => {
    setBusy(true)
    try {
      const { data } = await api.post(`/posts/${post.id}/rsvp/`)
      onChange({ ...post, attending: data.attending, going: data.going })
      toast.success(data.attending ? '¡Te inscribiste!' : 'Cancelaste tu inscripción')
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  const left = post.capacity ? post.capacity - post.going : null
  return (
    <Card pad={false} className={cx('overflow-hidden', post.is_expired && 'opacity-60')}>
      <div className="h-1.5" style={{ background: post.color }} />
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full px-2.5 py-0.5 font-semibold" style={{ background: `${post.color}26`, color: post.color }}>{post.kind_display}</span>
          {post.pinned && <span className="flex items-center gap-1 text-ink-400"><Pin className="h-3 w-3" />Fijada</span>}
          {post.vip_only && <span className="flex items-center gap-1 font-semibold text-amber-300"><Crown className="h-3 w-3" />VIP</span>}
          {post.branch_name && <span className="text-ink-500">Sede {post.branch_name}</span>}
          <span className="ml-auto text-ink-500">{timeAgo(post.created_at)}</span>
        </div>
        <h3 className="mt-3 font-display text-[26px] font-bold leading-tight text-white">{post.title}</h3>
        <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-300">{post.body}</p>

        {post.kind === 'event' && post.starts_at && (
          <div className="mt-4 grid gap-2 rounded-2xl bg-white/[0.03] p-4 text-sm sm:grid-cols-3">
            <span className="flex items-center gap-2 text-ink-200"><CalendarDays className="h-4 w-4 text-ink-500" />{date(post.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, {time(post.starts_at)}</span>
            {post.location && <span className="flex items-center gap-2 text-ink-200"><MapPin className="h-4 w-4 text-ink-500" />{post.location}</span>}
            <span className="flex items-center gap-2 text-ink-200"><Users className="h-4 w-4 text-ink-500" />{post.going} {post.going === 1 ? 'inscrito' : 'inscritos'}{left !== null ? ` · ${left} ${left === 1 ? 'cupo libre' : 'cupos libres'}` : ''}</span>
          </div>
        )}
        {post.kind === 'promo' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed p-4" style={{ borderColor: `${post.color}66` }}>
            <Tag className="h-5 w-5" style={{ color: post.color }} />
            <div className="flex-1 text-sm"><p className="text-ink-200">{post.is_expired ? 'Terminó el' : 'Válida hasta el'} {date(post.valid_until)}</p>{post.sponsor && <p className="text-xs text-ink-500">Con {post.sponsor.name}</p>}</div>
            {post.promo_code && (
              <button onClick={() => navigator.clipboard?.writeText(post.promo_code).then(() => toast.success('Código copiado'))} className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2 font-mono text-sm font-bold tracking-wider text-white hover:bg-white/[0.1]">
                {post.promo_code}<Copy className="h-3.5 w-3.5 text-ink-400" />
              </button>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          <button onClick={like} aria-label={post.liked ? 'Quitar me gusta' : 'Me gusta'} className={cx('flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold transition', post.liked ? 'bg-red-500/15 text-red-300' : 'text-ink-400 hover:bg-white/[0.05] hover:text-white')}>
            <Heart className={cx('h-4 w-4', post.liked && 'fill-current')} />{post.likes || ''}
          </button>
          {post.kind === 'event' && !post.is_expired && (
            <Button size="sm" variant={post.attending ? 'success' : 'primary'} loading={busy} disabled={!post.attending && left === 0} onClick={rsvp}>
              {post.attending ? 'Inscrito' : left === 0 ? 'Sin cupos' : 'Inscribirme'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

export default function News() {
  const [kind, setKind] = useState('')
  const { data, setData } = useApi('/posts/', { kind: kind || undefined, current: 1 })
  const { data: sponsors } = useApi('/sponsors/')
  const update = (p) => setData({ ...data, results: data.results.map((x) => (x.id === p.id ? p : x)) })
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-5">
        <PageHeader title="Novedades" subtitle="Lo último del gimnasio: anuncios, promociones y eventos." />
        <Tabs value={kind} onChange={setKind} tabs={[{ value: '', label: 'Todo' }, { value: 'news', label: 'Novedades' }, { value: 'promo', label: 'Promociones' }, { value: 'event', label: 'Eventos' }]} />
        {!data ? <Skeleton className="h-96" /> : data.results.length === 0 ? <Empty icon={Megaphone} title="Nada nuevo por ahora" text="Cuando el gimnasio publique algo, aparecerá aquí." /> : (
          <div className="space-y-4">{data.results.map((p) => <PostCard key={p.id} post={p} onChange={update} />)}</div>
        )}
      </div>
      {sponsors?.results?.length > 0 && (
        <aside className="space-y-3 lg:pt-[88px]">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold text-white">Nuestros auspiciantes</p><Link to="/auspiciantes" className="text-xs font-semibold text-brand">Ver todos</Link></div>
          {sponsors.results.slice(0, 4).map((s) => (
            <Card key={s.id} className="flex items-center gap-3 !p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-white" style={{ background: s.color }}>{s.initials}</span>
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{s.name}</p><p className="line-clamp-2 text-xs text-ink-400">{s.benefit || s.category}</p></div>
            </Card>
          ))}
        </aside>
      )}
    </div>
  )
}
