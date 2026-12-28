import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Shield, UserPlus, UsersRound } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { ROLE_LABEL, date } from '../../lib/format'
import { Avatar, Badge, Button, Card, Empty, PageHeader } from '../../components/ui'
import { Stars } from '../../components/Stars'
import MemberForm from '../../components/MemberForm'
import InviteLink from '../../components/InviteLink'

const ROLE_INFO = {
  owner: 'Todo: dinero, equipo, ajustes y socios.',
  admin: 'Socios, cobros, clases y recepción. No cambia dueños.',
  trainer: 'Rutinas, ejercicios, evaluaciones y asistencia. No ve dinero.',
}
const TONE = { owner: 'brand', admin: 'purple', trainer: 'blue' }

export default function Team() {
  const { data, reload } = useApi('/gym/members/', { team: 1, page_size: 100 })
  const [adding, setAdding] = useState(false)
  const [invite, setInvite] = useState(null)
  return (
    <div>
      <PageHeader title="Equipo" subtitle="Dueños, administradores y entrenadores con acceso al sistema." actions={<Button icon={UserPlus} onClick={() => setAdding(true)}>Agregar al equipo</Button>} />
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {Object.entries(ROLE_INFO).map(([role, text]) => (
          <Card key={role} className="flex gap-3">
            <Shield className="h-5 w-5 shrink-0 text-brand" />
            <div><p className="font-semibold text-white">{ROLE_LABEL[role]}</p><p className="text-sm text-ink-400">{text}</p></div>
          </Card>
        ))}
      </div>
      {data?.results.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.results.map((m) => (
            <Link key={m.id} to={`/socios/${m.id}`} className="card card-pad flex items-center gap-4 transition hover:border-ink-700">
              <Avatar name={m.user.full_name} initials={m.user.initials} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{m.user.full_name}</p>
                <p className="truncate text-sm text-ink-400">{m.user.email}</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge tone={TONE[m.role]}>{m.role_display}</Badge>
                  {m.rating?.avg && <Stars value={m.rating.avg} count={m.rating.count} />}
                  {!m.user.has_login && <Badge tone="amber">Invitación pendiente</Badge>}
                </div>
              </div>
              <span className="text-xs text-ink-500">desde {date(m.joined_on, { month: 'short', year: 'numeric' })}</span>
            </Link>
          ))}
        </div>
      ) : <Empty icon={UsersRound} title="Solo estás tú" text="Agrega a tus entrenadores y a recepción." />}
      {adding && <MemberForm open team onClose={() => setAdding(false)} onSaved={(m) => { reload(); if (m.invitation) setInvite({ member: m, invitation: m.invitation }) }} />}
      <InviteLink data={invite} onClose={() => setInvite(null)} />
    </div>
  )
}
