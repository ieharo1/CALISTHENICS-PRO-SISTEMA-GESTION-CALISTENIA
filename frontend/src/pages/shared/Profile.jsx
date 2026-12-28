import { useState } from 'react'
import toast from 'react-hot-toast'
import { KeyRound, LogOut, Save, Target, User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { ROLE_LABEL } from '../../lib/format'
import { useMembership, useRole, useSession } from '../../store/session'
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, PageHeader, Textarea } from '../../components/ui'
import InstallApp from '../../components/InstallApp'

export default function Profile() {
  const user = useSession((s) => s.user)
  const setUser = useSession((s) => s.setUser)
  const logout = useSession((s) => s.logout)
  const refresh = useSession((s) => s.refresh)
  const membership = useMembership()
  const { isMember } = useRole()
  const navigate = useNavigate()
  const [form, setForm] = useState({ first_name: user.first_name, last_name: user.last_name, phone: user.phone || '' })
  const [pwd, setPwd] = useState({ old_password: '', new_password: '' })
  const { data: me } = useApi(isMember ? '/gym/me/' : null)
  const [goals, setGoals] = useState(null)
  const g = goals || (me && { goals: me.goals, weight_goal_kg: me.weight_goal_kg || '', height_cm: me.height_cm || '', birth_date: me.birth_date || '', gender: me.gender || '', weekly_goal: me.weekly_goal, emergency_contact: me.emergency_contact, emergency_phone: me.emergency_phone })

  const saveProfile = async () => {
    try {
      const { data } = await api.patch('/auth/me/', form)
      setUser(data)
      if (isMember && g) await api.patch('/gym/me/', { ...g, weight_goal_kg: g.weight_goal_kg || null, height_cm: g.height_cm || null, birth_date: g.birth_date || null })
      toast.success('Perfil actualizado')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const changePassword = async () => {
    try {
      await api.post('/auth/change-password/', pwd)
      setPwd({ old_password: '', new_password: '' })
      toast.success('Contraseña cambiada')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const out = async () => {
    try { await api.post('/auth/logout/', { refresh }) } catch { /* igual se cierra */ }
    logout()
    navigate('/entrar')
  }

  return (
    <div>
      <PageHeader title="Mi perfil" />
      <div className="mb-5"><InstallApp dismissible={false} /></div>
      <Card className="relative mb-6 flex flex-wrap items-center gap-4">
        <Avatar name={user.full_name} initials={user.initials} size="xl" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[30px] font-bold leading-none text-white">{user.full_name}</p>
          <p className="mt-1 truncate text-sm text-ink-400">{user.email}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Badge tone="brand">{ROLE_LABEL[membership.role]}</Badge><Badge>{membership.gym.name}</Badge>{membership.code && <Badge>Socio {membership.code}</Badge>}</div>
        </div>
        <Button variant="secondary" size="sm" icon={LogOut} onClick={out} className="w-full sm:w-auto lg:hidden">Cerrar sesión</Button>
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Datos personales" icon={User} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre"><Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></Field>
            <Field label="Apellido"><Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></Field>
            <Field label="Teléfono" className="sm:col-span-2"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          </div>
          {isMember && g && (
            <div className="mt-5 grid gap-4 border-t border-ink-800 pt-5 sm:grid-cols-2">
              <p className="flex items-center gap-2 font-semibold text-white sm:col-span-2"><Target className="h-4 w-4 text-brand" />Mis metas</p>
              <Field label="Meta de peso (kg)"><Input type="number" step="0.1" value={g.weight_goal_kg} onChange={(e) => setGoals({ ...g, weight_goal_kg: e.target.value })} /></Field>
              <Field label="Estatura (cm)"><Input type="number" step="0.5" value={g.height_cm} onChange={(e) => setGoals({ ...g, height_cm: e.target.value })} /></Field>
              <Field label="Fecha de nacimiento"><Input type="date" value={g.birth_date} onChange={(e) => setGoals({ ...g, birth_date: e.target.value })} /></Field>
              <Field label="Sexo" hint="Para calcular tus calorías.">
                <select className="input" value={g.gender} onChange={(e) => setGoals({ ...g, gender: e.target.value })}>
                  <option value="">Sin especificar</option><option value="female">Femenino</option><option value="male">Masculino</option><option value="other">Otro</option>
                </select>
              </Field>
              <Field label="Entrenos por semana"><Input type="number" min="1" max="7" value={g.weekly_goal} onChange={(e) => setGoals({ ...g, weekly_goal: e.target.value })} /></Field>
              <Field label="Objetivo" className="sm:col-span-2"><Textarea rows={2} value={g.goals} onChange={(e) => setGoals({ ...g, goals: e.target.value })} /></Field>
              <Field label="Contacto de emergencia"><Input value={g.emergency_contact} onChange={(e) => setGoals({ ...g, emergency_contact: e.target.value })} /></Field>
              <Field label="Teléfono de emergencia"><Input value={g.emergency_phone} onChange={(e) => setGoals({ ...g, emergency_phone: e.target.value })} /></Field>
            </div>
          )}
          <Button className="mt-5" icon={Save} onClick={saveProfile}>Guardar</Button>
        </Card>
        <Card>
          <CardHeader title="Contraseña" icon={KeyRound} />
          <div className="space-y-4">
            <Field label="Contraseña actual"><Input type="password" value={pwd.old_password} onChange={(e) => setPwd({ ...pwd, old_password: e.target.value })} autoComplete="current-password" /></Field>
            <Field label="Nueva contraseña" hint="Mínimo 8 caracteres."><Input type="password" value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} autoComplete="new-password" /></Field>
            <Button variant="secondary" onClick={changePassword} disabled={!pwd.old_password || !pwd.new_password}>Cambiar contraseña</Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
