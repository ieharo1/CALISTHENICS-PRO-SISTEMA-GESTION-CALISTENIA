import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Eye, EyeOff, FlaskConical, Handshake, Mail, Megaphone, Pencil, Plus, Send, Star, Trash2, Users } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, date, time, timeAgo } from '../../lib/format'
import { useBranch, useCan } from '../../store/session'
import {
  Badge, Button, Card, CardHeader, ConfirmModal, Empty, Field, IconButton, Input, Modal, PageHeader, Select, Skeleton, Tabs, Textarea, Toggle,
} from '../../components/ui'
import { Stars } from '../../components/Stars'

const COLORS = ['#F97316', '#22C55E', '#3B82F6', '#A855F7', '#EAB308', '#EC4899', '#14B8A6', '#EF4444']
const KIND_TONE = { news: 'blue', promo: 'amber', event: 'purple' }
const pad = (n) => String(n).padStart(2, '0')
const localInput = (v) => { if (!v) return ''; const d = new Date(v); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` }

/* ------------------------------------------------------------------ Publicaciones */
function PostModal({ open, onClose, post, onSaved }) {
  const { branches } = useBranch()
  const { data: sponsors } = useApi(open ? '/sponsors/' : null)
  const blank = { kind: 'news', title: '', body: '', color: COLORS[0], pinned: false, vip_only: false, is_published: true, promo_code: '', valid_until: '', starts_at: '', ends_at: '', location: '', capacity: '', branch_id: '', sponsor_id: '', notify: true }
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(post?.id ? { ...blank, ...post, branch_id: post.branch_id ?? '', sponsor_id: post.sponsor?.id ?? '', valid_until: post.valid_until ?? '', starts_at: localInput(post.starts_at), ends_at: localInput(post.ends_at), capacity: post.capacity ?? '', notify: false } : { ...blank, kind: post?.kind || 'news' })
  }, [open, post])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true); setErrors({})
    const body = { ...form }
    ;['branch_id', 'sponsor_id', 'capacity', 'valid_until'].forEach((k) => { if (body[k] === '') body[k] = null })
    body.starts_at = form.starts_at ? new Date(form.starts_at).toISOString() : null
    body.ends_at = form.ends_at ? new Date(form.ends_at).toISOString() : null
    delete body.sponsor
    try {
      if (post?.id) await api.patch(`/posts/${post.id}/`, body)
      else await api.post('/posts/', body)
      toast.success(post?.id ? 'Publicación actualizada' : form.notify && form.is_published ? 'Publicado y avisado a los socios' : 'Publicación guardada')
      onSaved(); onClose()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title={post?.id ? 'Editar publicación' : 'Nueva publicación'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button icon={Send} loading={saving} onClick={save}>{post?.id ? 'Guardar cambios' : 'Publicar'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Tabs value={form.kind} onChange={(v) => setForm({ ...form, kind: v })} tabs={[{ value: 'news', label: 'Novedad' }, { value: 'promo', label: 'Promoción' }, { value: 'event', label: 'Evento' }]} /></div>
        <Field label="Título" error={errors.title?.[0]} className="sm:col-span-2"><Input value={form.title} onChange={set('title')} maxLength={140} /></Field>
        <Field label="Texto" error={errors.body?.[0]} className="sm:col-span-2"><Textarea rows={4} value={form.body} onChange={set('body')} /></Field>
        {form.kind === 'promo' && <>
          <Field label="Válida hasta" error={errors.valid_until?.[0]}><Input type="date" value={form.valid_until} onChange={set('valid_until')} /></Field>
          <Field label="Código (opcional)"><Input value={form.promo_code} onChange={set('promo_code')} placeholder="ENERO20" /></Field>
          <Field label="Auspiciante (opcional)" className="sm:col-span-2"><Select value={form.sponsor_id} onChange={set('sponsor_id')}><option value="">Ninguno</option>{(sponsors?.results || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        </>}
        {form.kind === 'event' && <>
          <Field label="Inicio" error={errors.starts_at?.[0]}><Input type="datetime-local" value={form.starts_at} onChange={set('starts_at')} /></Field>
          <Field label="Fin" error={errors.ends_at?.[0]}><Input type="datetime-local" value={form.ends_at} onChange={set('ends_at')} /></Field>
          <Field label="Lugar"><Input value={form.location} onChange={set('location')} /></Field>
          <Field label="Cupos (vacío = sin límite)"><Input type="number" min="1" value={form.capacity} onChange={set('capacity')} /></Field>
        </>}
        <Field label="Para"><Select value={form.branch_id} onChange={set('branch_id')}><option value="">Todas las sedes</option>{branches.map((b) => <option key={b.id} value={b.id}>Sede {b.name}</option>)}</Select></Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2 pt-1">{COLORS.map((c) => <button key={c} aria-label={`Color ${c}`} onClick={() => setForm({ ...form, color: c })} className={cx('h-7 w-7 rounded-full ring-offset-2 ring-offset-ink-900', form.color === c && 'ring-2 ring-white')} style={{ background: c }} />)}</div>
        </Field>
        <div className="space-y-3 sm:col-span-2">
          <Toggle checked={form.pinned} onChange={(v) => setForm({ ...form, pinned: v })} label="Fijar arriba del muro" />
          <Toggle checked={form.vip_only} onChange={(v) => setForm({ ...form, vip_only: v })} label="Solo para socios VIP" />
          <Toggle checked={form.is_published} onChange={(v) => setForm({ ...form, is_published: v })} label="Publicada" description="Si la apagas, queda guardada como borrador." />
          {(!post?.id || !post.notified) && <Toggle checked={form.notify} onChange={(v) => setForm({ ...form, notify: v })} label="Avisar a los socios" description="Les llega una notificación en la app y un correo (en modo de prueba, a la consola del servidor)." />}
        </div>
      </div>
    </Modal>
  )
}

function Posts() {
  const [kind, setKind] = useState('')
  const { data, reload } = useApi('/posts/', { kind: kind || undefined })
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [attendees, setAttendees] = useState(null)
  const showAttendees = async (p) => {
    try { const { data: d } = await api.get(`/posts/${p.id}/attendees/`); setAttendees({ post: p, list: d }) } catch (e) { toast.error(errorMessage(e)) }
  }
  const remove = async () => {
    try { await api.delete(`/posts/${removing.id}/`); toast.success('Publicación borrada'); setRemoving(null); reload() } catch (e) { toast.error(errorMessage(e)) }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={kind} onChange={setKind} tabs={[{ value: '', label: 'Todo' }, { value: 'news', label: 'Novedades' }, { value: 'promo', label: 'Promociones' }, { value: 'event', label: 'Eventos' }]} />
        <Button icon={Plus} onClick={() => setEditing({ kind: kind || 'news' })}>Nueva publicación</Button>
      </div>
      {!data ? <Skeleton className="h-80" /> : data.results.length === 0 ? <Empty icon={Megaphone} title="Aún no hay publicaciones" text="Comparte horarios, promociones y eventos con tus socios." /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.results.map((p) => (
            <Card key={p.id} className="relative overflow-hidden">
              <span className="absolute inset-x-0 top-0 h-1" style={{ background: p.color }} />
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={KIND_TONE[p.kind]}>{p.kind_display}</Badge>
                    {!p.is_published && <Badge tone="gray">Borrador</Badge>}
                    {p.pinned && <Badge tone="gray">Fijada</Badge>}
                    {p.vip_only && <Badge tone="amber">VIP</Badge>}
                    {p.is_expired && <Badge tone="gray">Terminada</Badge>}
                  </div>
                  <p className="mt-2 font-display text-xl font-bold leading-tight text-white">{p.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-400">{p.body}</p>
                </div>
                <div className="flex">
                  <IconButton icon={Pencil} label="Editar" onClick={() => setEditing(p)} />
                  <IconButton icon={Trash2} label="Borrar" onClick={() => setRemoving(p)} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                <span>{p.branch_name ? `Sede ${p.branch_name}` : 'Todas las sedes'}</span>
                {p.kind === 'event' && p.starts_at && <span>{date(p.starts_at, { day: 'numeric', month: 'short' })} {time(p.starts_at)}</span>}
                {p.kind === 'promo' && p.valid_until && <span>Hasta {date(p.valid_until, { day: 'numeric', month: 'short' })}{p.promo_code ? ` · ${p.promo_code}` : ''}</span>}
                <span>{p.likes} {p.likes === 1 ? 'me gusta' : 'me gusta'}</span>
                {p.notified && <span className="text-emerald-300">Socios avisados</span>}
                <span className="ml-auto">{p.author} · {timeAgo(p.created_at)}</span>
              </div>
              {p.kind === 'event' && <Button size="sm" variant="secondary" icon={Users} className="mt-3" onClick={() => showAttendees(p)}>{p.going} {p.going === 1 ? 'inscrito' : 'inscritos'}{p.capacity ? ` de ${p.capacity}` : ''}</Button>}
            </Card>
          ))}
        </div>
      )}
      <PostModal open={!!editing} post={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} danger title="¿Borrar esta publicación?" confirmLabel="Borrar" text={removing?.title} />
      <Modal open={!!attendees} onClose={() => setAttendees(null)} title="Inscritos" subtitle={attendees?.post.title}>
        {attendees?.list.length ? (
          <ul className="divide-y divide-white/[0.06]">{attendees.list.map((a) => <li key={a.id} className="flex justify-between py-2.5 text-sm"><span className="text-white">{a.name}</span><span className="text-ink-500">Socio {a.code}</span></li>)}</ul>
        ) : <p className="text-sm text-ink-400">Nadie se ha inscrito todavía.</p>}
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ Auspiciantes */
function SponsorModal({ open, onClose, sponsor, onSaved }) {
  const blank = { name: '', category: '', description: '', benefit: '', promo_code: '', website: '', phone: '', address: '', tier: 'silver', color: COLORS[2], starts_on: '', ends_on: '', is_active: true }
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (open) { setErrors({}); setForm(sponsor?.id ? { ...blank, ...sponsor, starts_on: sponsor.starts_on ?? '', ends_on: sponsor.ends_on ?? '' } : blank) } }, [open, sponsor])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true); setErrors({})
    const body = { ...form, starts_on: form.starts_on || null, ends_on: form.ends_on || null }
    try {
      if (sponsor?.id) await api.patch(`/sponsors/${sponsor.id}/`, body)
      else await api.post('/sponsors/', body)
      toast.success(sponsor?.id ? 'Auspiciante actualizado' : 'Auspiciante agregado'); onSaved(); onClose()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title={sponsor?.id ? `Editar ${sponsor.name}` : 'Nuevo auspiciante'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" error={errors.name?.[0]}><Input value={form.name} onChange={set('name')} /></Field>
        <Field label="Rubro"><Input value={form.category} onChange={set('category')} placeholder="Nutrición, fisioterapia…" /></Field>
        <Field label="Beneficio para socios" className="sm:col-span-2"><Input value={form.benefit} onChange={set('benefit')} placeholder="15 % de descuento mostrando tu pase" /></Field>
        <Field label="Descripción" className="sm:col-span-2"><Textarea rows={2} value={form.description} onChange={set('description')} /></Field>
        <Field label="Código de descuento"><Input value={form.promo_code} onChange={set('promo_code')} /></Field>
        <Field label="Nivel"><Select value={form.tier} onChange={set('tier')}><option value="gold">Oro</option><option value="silver">Plata</option><option value="bronze">Bronce</option></Select></Field>
        <Field label="Teléfono"><Input value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Sitio web" error={errors.website?.[0]}><Input value={form.website} onChange={set('website')} placeholder="https://" /></Field>
        <Field label="Dirección" className="sm:col-span-2"><Input value={form.address} onChange={set('address')} /></Field>
        <Field label="Desde"><Input type="date" value={form.starts_on} onChange={set('starts_on')} /></Field>
        <Field label="Hasta" error={errors.ends_on?.[0]}><Input type="date" value={form.ends_on} onChange={set('ends_on')} /></Field>
        <Field label="Color" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">{COLORS.map((c) => <button key={c} aria-label={`Color ${c}`} onClick={() => setForm({ ...form, color: c })} className={cx('h-8 w-8 rounded-full ring-offset-2 ring-offset-ink-900', form.color === c && 'ring-2 ring-white')} style={{ background: c }} />)}</div>
        </Field>
        {sponsor?.id && <div className="sm:col-span-2"><Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Visible para los socios" /></div>}
      </div>
    </Modal>
  )
}

function SponsorsTab() {
  const { data, reload } = useApi('/sponsors/')
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const remove = async () => {
    try { await api.delete(`/sponsors/${removing.id}/`); toast.success('Auspiciante quitado'); setRemoving(null); reload() } catch (e) { toast.error(errorMessage(e)) }
  }
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button icon={Plus} onClick={() => setEditing({})}>Nuevo auspiciante</Button></div>
      {!data ? <Skeleton className="h-60" /> : data.results.length === 0 ? <Empty icon={Handshake} title="Sin auspiciantes" text="Agrega marcas aliadas y los beneficios que dan a tus socios." /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.results.map((s) => (
            <Card key={s.id} className={cx(!s.is_active && 'opacity-50')}>
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-xl font-bold text-white" style={{ background: s.color }}>{s.initials}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-semibold text-white">{s.name}</p><p className="text-xs text-ink-500">{s.category} · {s.tier_display}</p></div>
                <IconButton icon={Pencil} label="Editar" onClick={() => setEditing(s)} />
                <IconButton icon={Trash2} label="Quitar" onClick={() => setRemoving(s)} />
              </div>
              {s.benefit && <p className="mt-3 text-sm text-ink-300">{s.benefit}</p>}
              <p className="mt-2 text-xs text-ink-500">{s.ends_on ? `Hasta el ${date(s.ends_on)}` : 'Sin fecha de fin'}{s.promo_code ? ` · Código ${s.promo_code}` : ''}</p>
            </Card>
          ))}
        </div>
      )}
      <SponsorModal open={!!editing} sponsor={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} danger title={`¿Quitar a ${removing?.name}?`} confirmLabel="Quitar" />
    </div>
  )
}

/* ------------------------------------------------------------------ Calificaciones */
function RatingsTab() {
  const can = useCan()
  const { data, reload } = useApi('/ratings/summary/')
  if (!data) return <Skeleton className="h-80" />
  if (!data.count) return <Empty icon={Star} title="Todavía no hay calificaciones" text="Los socios califican las clases a las que asistieron, a sus entrenadores y lo que compraron." />
  const max = Math.max(1, ...data.distribution.map((d) => d.count))
  const toggle = async (r) => { try { await api.post(`/ratings/${r.id}/hide/`); reload() } catch (e) { toast.error(errorMessage(e)) } }
  const List = ({ title, rows }) => (
    <Card>
      <CardHeader title={title} />
      {rows.length ? <ul className="mt-3 space-y-2.5">{rows.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 text-sm"><span className="truncate text-ink-200">{r.name}</span><Stars value={r.avg} count={r.count} /></li>)}</ul> : <p className="mt-3 text-sm text-ink-500">Sin calificaciones.</p>}
    </Card>
  )
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <Card className="flex flex-col items-center justify-center text-center">
          <p className="kpi text-[64px]">{data.avg}</p>
          <Stars value={data.avg} size="lg" className="mt-1" />
          <p className="mt-2 text-sm text-ink-400">{data.count} calificaciones</p>
        </Card>
        <Card>
          <CardHeader title="Cómo califican" />
          <ul className="mt-3 space-y-2">{data.distribution.map((d) => (
            <li key={d.stars} className="flex items-center gap-3 text-sm"><span className="w-20 shrink-0 whitespace-nowrap text-ink-300">{d.stars} {d.stars === 1 ? 'estrella' : 'estrellas'}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-amber-400" style={{ width: `${(d.count / max) * 100}%` }} /></div>
              <span className="num w-8 text-right text-ink-200">{d.count}</span></li>
          ))}</ul>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <List title="Clases" rows={data.classes} />
        <List title="Entrenadores" rows={data.trainers} />
        <List title="Productos" rows={data.products} />
      </div>
      <Card>
        <CardHeader title="Comentarios recientes" subtitle={can('news.manage') ? 'Puedes ocultar un comentario para que los socios no lo vean.' : undefined} />
        <ul className="mt-3 divide-y divide-white/[0.06]">
          {data.recent.map((r) => (
            <li key={r.id} className={cx('flex items-start gap-4 py-3', r.is_hidden && 'opacity-50')}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><Stars value={r.stars} /><span className="text-sm font-semibold text-white">{r.target_name}</span><Badge tone="gray">{{ class: 'Clase', trainer: 'Entrenador', product: 'Producto' }[r.target]}</Badge></div>
                <p className="mt-1 text-sm text-ink-300">“{r.comment}”</p>
                <p className="text-xs text-ink-500">{r.member_name} · {timeAgo(r.updated_at)}</p>
              </div>
              {can('news.manage') && <IconButton icon={r.is_hidden ? Eye : EyeOff} label={r.is_hidden ? 'Mostrar comentario' : 'Ocultar comentario'} onClick={() => toggle(r)} />}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ Correos */
function EmailsTab() {
  const { data, reload } = useApi('/notifications/emails/')
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try { const { data: d } = await api.post('/notifications/reminders/'); toast.success(d.total ? `Se enviaron ${d.total} recordatorios` : 'No había recordatorios pendientes para hoy'); reload() } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  if (!data) return <Skeleton className="h-80" />
  return (
    <div className="space-y-4">
      {data.mode === 'test' && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-400/20 bg-sky-500/[0.07] px-4 py-3 text-sm text-sky-100">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <p><span className="font-semibold">Correo en modo de prueba.</span> Los correos se escriben en la consola del servidor y quedan en esta lista. No se envía nada a nadie. Para enviarlos de verdad hay que configurar un servidor de correo.</p>
        </div>
      )}
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1"><p className="font-semibold text-white">Recordatorios automáticos</p><p className="text-sm text-ink-400">Membresías por vencer, vencidas hace poco y cumpleaños. Corren una vez al día; aquí puedes lanzarlos ahora.</p></div>
        <Button icon={Send} loading={busy} onClick={run}>Enviar recordatorios ahora</Button>
      </Card>
      {data.results.length === 0 ? <Empty icon={Mail} title="Aún no se ha enviado ningún correo" /> : (
        <Card pad={false} className="overflow-hidden">
          <ul className="divide-y divide-white/[0.06]">
            {data.results.map((m) => (
              <li key={m.id}>
                <button onClick={() => setOpen(m)} className="flex w-full items-center gap-4 px-5 py-3 text-left text-sm hover:bg-white/[0.02]">
                  <Mail className="h-4 w-4 shrink-0 text-ink-500" />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-white">{m.subject}</span><span className="block truncate text-xs text-ink-500">Para {m.to}</span></span>
                  <Badge tone={m.status === 'sent' ? (data.mode === 'test' ? 'blue' : 'green') : 'red'}>{m.status === 'sent' ? (data.mode === 'test' ? 'En consola' : 'Enviado') : 'Falló'}</Badge>
                  <span className="hidden w-24 text-right text-xs text-ink-500 sm:block">{timeAgo(m.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.subject} subtitle={open ? `Para ${open.to}` : ''}>
        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-200">{open?.body}</pre>
      </Modal>
    </div>
  )
}

export default function Community() {
  const can = useCan()
  const tabs = [
    can('news.manage') && { value: 'posts', label: 'Publicaciones' },
    can('news.manage') && { value: 'sponsors', label: 'Auspiciantes' },
    can('reports.view') && { value: 'ratings', label: 'Calificaciones' },
    can('settings.manage') && { value: 'emails', label: 'Correos y recordatorios' },
  ].filter(Boolean)
  const [tab, setTab] = useState(tabs[0]?.value)
  return (
    <div className="space-y-6">
      <PageHeader title="Comunidad" subtitle="Novedades, promociones, eventos, auspiciantes y lo que opinan tus socios." actions={<Tabs value={tab} onChange={setTab} tabs={tabs} />} />
      {tab === 'posts' && <Posts />}
      {tab === 'sponsors' && <SponsorsTab />}
      {tab === 'ratings' && <RatingsTab />}
      {tab === 'emails' && <EmailsTab />}
    </div>
  )
}
