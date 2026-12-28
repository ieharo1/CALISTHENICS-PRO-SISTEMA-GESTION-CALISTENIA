import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { KeyRound } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { homePathFor, useSession } from '../../store/session'
import { ROLE_LABEL } from '../../lib/format'
import AuthLayout from '../../layouts/AuthLayout'
import { Button, Field, Input, PageLoader } from '../../components/ui'

export default function AcceptInvite() {
  const { token } = useParams()
  const [invite, setInvite] = useState(null)
  const [invalid, setInvalid] = useState(false)
  const [form, setForm] = useState({ first_name: '', last_name: '', password: '' })
  const [loading, setLoading] = useState(false)
  const setSession = useSession((s) => s.setSession)
  const navigate = useNavigate()

  useEffect(() => {
    api.get(`/auth/invite/${token}/`)
      .then(({ data }) => {
        setInvite(data)
        setForm((f) => ({ ...f, first_name: data.first_name, last_name: data.last_name }))
      })
      .catch(() => setInvalid(true))
  }, [token])

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/accept-invite/', { token, ...form })
      setSession(data)
      toast.success('¡Listo! Ya tienes acceso.')
      navigate(homePathFor(data.memberships[0]?.role))
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (invalid)
    return (
      <AuthLayout title="Invitación no válida" subtitle="El enlace ya se usó o venció. Pide uno nuevo en tu gimnasio." footer={<Link className="link" to="/entrar">Ir a entrar</Link>} />
    )
  if (!invite) return <PageLoader />
  return (
    <AuthLayout title={`Te invitaron a ${invite.gym.name}`} subtitle={`Entrarás como ${ROLE_LABEL[invite.role].toLowerCase()} con ${invite.email}. Solo falta tu contraseña.`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre"><Input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></Field>
          <Field label="Apellido"><Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></Field>
        </div>
        <Field label="Crea tu contraseña" hint="Mínimo 8 caracteres.">
          <Input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading} icon={KeyRound}>Activar mi cuenta</Button>
      </form>
    </AuthLayout>
  )
}
