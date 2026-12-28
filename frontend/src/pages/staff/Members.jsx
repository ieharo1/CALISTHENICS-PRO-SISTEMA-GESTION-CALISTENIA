import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, FileSpreadsheet, UserPlus, Users } from 'lucide-react'
import api from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { date, MEMBER_STATUS } from '../../lib/format'
import { useRole } from '../../store/session'
import { Avatar, Badge, Button, Card, Empty, PageHeader, Pagination, SearchBox, Skeleton, Tabs } from '../../components/ui'
import MemberForm from '../../components/MemberForm'
import InviteLink from '../../components/InviteLink'
import ImportMembers from '../../components/ImportMembers'

const TABS = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Al día' },
  { value: 'expiring', label: 'Por vencer' },
  { value: 'expired', label: 'Vencidos' },
  { value: 'frozen', label: 'Congelados' },
  { value: 'none', label: 'Sin plan' },
]

export default function Members() {
  const [params, setParams] = useSearchParams()
  const { isManager } = useRole()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(params.get('nuevo') === '1')
  const [importing, setImporting] = useState(false)
  const [invite, setInvite] = useState(null)
  const status = params.get('status') || ''
  const q = useDebounced(search)
  const { data, loading, reload } = useApi('/gym/members/', { search: q, status, page, ordering: 'user__first_name' })
  useEffect(() => setPage(1), [q, status])

  const exportCsv = async () => {
    const res = await api.get('/gym/members/export/', { params: { status, search: q }, responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = 'socios.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <PageHeader
        title="Socios"
        subtitle={data ? `${data.count} ${status ? MEMBER_STATUS[status]?.label.toLowerCase() : 'en total'}` : ' '}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>Exportar</Button>
            {isManager && <Button variant="secondary" icon={FileSpreadsheet} onClick={() => setImporting(true)}>Importar</Button>}
            {isManager && <Button icon={UserPlus} onClick={() => setCreating(true)}>Nuevo socio</Button>}
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs tabs={TABS} value={status} onChange={(v) => setParams(v ? { status: v } : {})} className="overflow-x-auto" />
        <SearchBox value={search} onChange={setSearch} placeholder="Nombre, código, correo o teléfono" className="lg:w-80" />
      </div>
      <Card pad={false} className="overflow-hidden">
        {loading && !data ? (
          <div className="space-y-2 p-4">{[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : data?.results.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-white/[0.06] text-left text-xs font-medium text-ink-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Socio</th>
                  <th className="px-3 py-3 font-medium">Código</th>
                  <th className="px-3 py-3 font-medium">Estado</th>
                  <th className="hidden px-3 py-3 font-medium md:table-cell">Vence</th>
                  <th className="hidden px-3 py-3 font-medium lg:table-cell">Entrenador</th>
                  <th className="hidden px-3 py-3 font-medium lg:table-cell">Ingreso</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((m) => {
                  const st = MEMBER_STATUS[m.membership_status]
                  return (
                    <tr key={m.id} className="table-row">
                      <td className="px-5 py-3">
                        <Link to={`/socios/${m.id}`} className="flex items-center gap-3">
                          <Avatar name={m.user.full_name} initials={m.user.initials} size="sm" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-white">{m.user.full_name}</span>
                            <span className="block truncate text-xs text-ink-500">{m.user.email || m.user.phone || 'Sin contacto'}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="num px-3 py-3 text-lg text-ink-300">{m.code}</td>
                      <td className="px-3 py-3"><Badge tone={st.tone} dot>{st.label}</Badge></td>
                      <td className="hidden px-3 py-3 text-ink-300 md:table-cell">{m.membership_end ? date(m.membership_end) : '—'}</td>
                      <td className="hidden px-3 py-3 text-ink-300 lg:table-cell">{m.trainer?.name || '—'}</td>
                      <td className="hidden px-3 py-3 text-ink-400 lg:table-cell">{date(m.joined_on)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <Empty icon={Users} title={q || status ? 'No hay socios con ese filtro' : 'Aún no tienes socios'} text={!q && !status ? 'Registra el primero o comparte el código de tu gimnasio para que se unan solos.' : undefined}
              action={isManager && !q && <Button icon={UserPlus} onClick={() => setCreating(true)}>Nuevo socio</Button>} />
          </div>
        )}
        <div className="px-5 pb-4">
          <Pagination page={page} count={data?.count} onChange={setPage} />
        </div>
      </Card>
      {creating && (
        <MemberForm open onClose={() => { setCreating(false); setParams(status ? { status } : {}) }}
          onSaved={(m) => { reload(); if (m.invitation) setInvite({ member: m, invitation: m.invitation }) }} />
      )}
      <InviteLink data={invite} onClose={() => setInvite(null)} />
      <ImportMembers open={importing} onClose={() => setImporting(false)} onDone={reload} />
    </div>
  )
}
