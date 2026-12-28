import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { UserPlus } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useSession } from '../../store/session'
import AuthLayout from '../../layouts/AuthLayout'
import { Button, Field, Input } from '../../components/ui'

export default function JoinGym() {
  const [params] = useSearchParams()
  const [form, setForm] = useState({ code: params.get('codigo') || '', first_name: '', last_name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const setSession = useSession((s) => s.setSession)
  const navigate = useNavigate()
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrors({})
    try {
      const { data } = await api.post('/auth/join/', form)
      setSession(data)
      toast.success(`¡Bienvenido a ${data.memberships[0].gym.name}!`)
      navigate('/inicio')
    } catch (err) {
      setErrors(err.response?.data?.details || {})
      toast.error(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }
  const err = (k) => errors[k]?.[0]

  return (
    <AuthLayout
      title="Únete a tu gimnasio"
      subtitle="Pide el código en recepción y crea tu cuenta para ver tus rutinas y tu progreso."
      footer={<>¿Ya tienes cuenta? <Link className="link" to="/entrar">Entra aquí</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Código del gimnasio" error={err('code')}>
          <Input required value={form.code} onChange={set('code')} placeholder="Ej. FUERZA" className="font-mono uppercase tracking-[.3em]" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={err('first_name')}>
            <Input required value={form.first_name} onChange={set('first_name')} />
          </Field>
          <Field label="Apellido">
            <Input value={form.last_name} onChange={set('last_name')} />
          </Field>
        </div>
        <Field label="Correo" error={err('email')}>
          <Input type="email" required value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Contraseña" error={err('password') || err('non_field_errors')}>
          <Input type="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading} icon={UserPlus}>
          Crear mi cuenta
        </Button>
      </form>
    </AuthLayout>
  )
}
