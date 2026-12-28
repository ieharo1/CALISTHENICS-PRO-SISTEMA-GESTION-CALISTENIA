import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { homePathFor, useSession } from '../../store/session'
import AuthLayout from '../../layouts/AuthLayout'
import { Button, Field, Input } from '../../components/ui'

const DEMOS = [
  { label: 'Dueño', email: 'dueno@demo.com' },
  { label: 'Recepción', email: 'recepcion@demo.com' },
  { label: 'Entrenador', email: 'entrenador@demo.com' },
  { label: 'Socio', email: 'socio@demo.com' },
]

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const setSession = useSession((s) => s.setSession)
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const submit = async (e, creds = form) => {
    e?.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login/', creds)
      if (!data.memberships.length) {
        toast.error('Tu cuenta no pertenece a ningún gimnasio todavía.')
        return
      }
      setSession(data)
      toast.success(`¡Hola, ${data.user.first_name || 'de nuevo'}!`)
      navigate(homePathFor(data.memberships[0].role))
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Entra a tu gimnasio"
      subtitle={params.get('sin-gimnasio') ? 'Tu cuenta aún no está en ningún gimnasio.' : 'Dueños, entrenadores y socios usan la misma entrada.'}
      footer={
        <>
          ¿Tienes un gimnasio? <Link className="link" to="/crear-gimnasio">Créalo gratis</Link> · ¿Eres socio?{' '}
          <Link className="link" to="/unirme">Únete con un código</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Correo">
          <Input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="tu@correo.com" />
        </Field>
        <Field label="Contraseña">
          <div className="relative">
            <Input type={show ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" className="pr-11" />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-500 hover:text-white">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading} icon={LogIn}>
          Entrar
        </Button>
      </form>
      <div className="mt-8 rounded-2xl border border-ink-800 bg-ink-900 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Probar la demo</p>
        <p className="mt-1 text-xs text-ink-500">Disponible si el servidor cargó los datos de ejemplo (contraseña demo12345).</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DEMOS.map((d) => (
            <Button key={d.email} variant="secondary" size="sm" onClick={() => submit(null, { email: d.email, password: 'demo12345' })}>
              {d.label}
            </Button>
          ))}
        </div>
      </div>
    </AuthLayout>
  )
}
