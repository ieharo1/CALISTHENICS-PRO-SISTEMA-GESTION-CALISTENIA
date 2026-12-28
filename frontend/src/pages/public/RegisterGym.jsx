import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Building2 } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useSession } from '../../store/session'
import AuthLayout from '../../layouts/AuthLayout'
import { Button, Field, Input } from '../../components/ui'

export default function RegisterGym() {
  const [form, setForm] = useState({ gym_name: '', city: '', first_name: '', last_name: '', email: '', phone: '', password: '' })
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
      const { data } = await api.post('/auth/register-gym/', form)
      setSession(data)
      toast.success('¡Tu gimnasio está listo! Ya creamos 4 planes para empezar.')
      navigate('/primeros-pasos')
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
      title="Crea tu gimnasio"
      subtitle="En un minuto tienes tu panel listo, con planes de ejemplo que puedes cambiar."
      footer={<>¿Ya tienes cuenta? <Link className="link" to="/entrar">Entra aquí</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <Field label="Nombre del gimnasio" error={err('gym_name')}>
            <Input required value={form.gym_name} onChange={set('gym_name')} placeholder="Ej. Barras del Sur" />
          </Field>
          <Field label="Ciudad">
            <Input value={form.city} onChange={set('city')} placeholder="Quito" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tu nombre" error={err('first_name')}>
            <Input required value={form.first_name} onChange={set('first_name')} />
          </Field>
          <Field label="Apellido">
            <Input value={form.last_name} onChange={set('last_name')} />
          </Field>
        </div>
        <Field label="Correo" error={err('email')}>
          <Input type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
        </Field>
        <Field label="Teléfono o WhatsApp">
          <Input value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Contraseña" error={err('password') || err('non_field_errors')} hint="Mínimo 8 caracteres, que no sea solo números.">
          <Input type="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading} icon={Building2}>
          Crear mi gimnasio
        </Button>
      </form>
    </AuthLayout>
  )
}
