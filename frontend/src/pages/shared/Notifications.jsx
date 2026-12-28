import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Bell, CheckCheck } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { cx, date, time } from '../../lib/format'
import { Badge, Button, Card, Empty, PageHeader, Pagination, Skeleton, Tabs, Toggle } from '../../components/ui'

const TONE = { news: 'blue', promo: 'amber', event: 'purple', membership: 'red', order: 'green', invoice: 'blue', training: 'brand', birthday: 'brand', guest: 'green', staff: 'gray' }

export default function Notifications() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const { data, reload } = useApi('/notifications/', { unread: filter || undefined, page })
  const { data: prefs, setData: setPrefs } = useApi('/notifications/preferences/')
  const open = async (n) => {
    if (!n.read_at) await api.post(`/notifications/${n.id}/read/`).catch(() => {})
    if (n.link) navigate(n.link); else reload()
  }
  const readAll = async () => { await api.post('/notifications/read_all/'); reload(); toast.success('Todo marcado como leído') }
  const toggleEmail = async (v) => {
    try { const { data: d } = await api.put('/notifications/preferences/', { email_notifications: v }); setPrefs(d); toast.success(v ? 'Te avisaremos también por correo' : 'Ya no te mandaremos correos') } catch (e) { toast.error(errorMessage(e)) }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Notificaciones" subtitle="Avisos del gimnasio, tus pedidos, tus planes y tus eventos."
        actions={data?.unread > 0 && <Button variant="secondary" icon={CheckCheck} onClick={readAll}>Marcar todo como leído</Button>} />
      {prefs && (
        <Card><Toggle checked={prefs.email_notifications} onChange={toggleEmail} label="Recibir también por correo" description={`Se envían a ${prefs.email}.`} /></Card>
      )}
      <Tabs value={filter} onChange={(v) => { setFilter(v); setPage(1) }} tabs={[{ value: '', label: 'Todas' }, { value: '1', label: 'Sin leer', count: data?.unread }]} />
      {!data ? <Skeleton className="h-72" /> : data.results.length === 0 ? <Empty icon={Bell} title="Nada por aquí" text="Cuando el gimnasio publique algo o tengas novedades, aparecerán aquí." /> : (
        <Card pad={false} className="overflow-hidden">
          <ul className="divide-y divide-white/[0.06]">
            {data.results.map((n) => (
              <li key={n.id}>
                <button onClick={() => open(n)} className="flex w-full gap-4 px-5 py-4 text-left hover:bg-white/[0.02]">
                  <span className={cx('mt-2 h-2 w-2 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-brand')} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2"><span className={cx('text-[15px]', n.read_at ? 'text-ink-200' : 'font-semibold text-white')}>{n.title}</span><Badge tone={TONE[n.kind]}>{n.kind_display}</Badge></span>
                    {n.body && <span className="mt-1 block whitespace-pre-line text-sm text-ink-400">{n.body}</span>}
                    <span className="mt-1 block text-xs text-ink-500">{date(n.created_at)} · {time(n.created_at)}{n.emailed ? ' · también por correo' : ''}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
    </div>
  )
}
