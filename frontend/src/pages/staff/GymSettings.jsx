import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Building2, Copy, KeyRound, Palette, RefreshCw, Save, ShieldCheck, Crown } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { hexToRgb } from '../../lib/format'
import { useCan, useSession } from '../../store/session'
import BranchesSettings from './BranchesSettings'
import PermissionsSettings from './PermissionsSettings'
import { Button, Card, CardHeader, Field, Input, PageHeader, PageLoader, Select, Tabs, Toggle } from '../../components/ui'

const COLORS = ['#F97316', '#22C55E', '#EAB308', '#EF4444', '#3B82F6', '#A855F7', '#06B6D4', '#EC4899', '#84CC16', '#F43F5E']
const ZONES = ['America/Guayaquil', 'America/Bogota', 'America/Lima', 'America/Mexico_City', 'America/Santiago', 'America/Argentina/Buenos_Aires', 'America/Caracas', 'America/La_Paz', 'America/Panama', 'America/New_York', 'Europe/Madrid']
const CURRENCIES = ['USD', 'COP', 'PEN', 'MXN', 'CLP', 'ARS', 'BOB', 'EUR']

function GeneralSettings() {
  const { data, loading, setData } = useApi('/gym/settings/')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const memberships = useSession((s) => s.memberships)
  const setMemberships = useSession((s) => s.setMemberships)
  useEffect(() => {
    if (data) setForm(data)
  }, [data])
  useEffect(() => {
    if (form?.brand_color) document.documentElement.style.setProperty('--brand', hexToRgb(form.brand_color))
  }, [form?.brand_color])
  if (loading || !form) return <PageLoader />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = async () => {
    setSaving(true)
    try {
      const { logo: _logo, join_code: _code, ...body } = form
      const { data: saved } = await api.patch('/gym/settings/', body)
      setData(saved)
      setMemberships(memberships.map((m) => (m.gym.id === saved.id ? { ...m, gym: { ...m.gym, name: saved.name, brand_color: saved.brand_color, currency: saved.currency } } : m)))
      toast.success('Ajustes guardados')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  const regenerate = async () => {
    const { data: r } = await api.post('/gym/settings/regenerate-code/')
    setForm({ ...form, join_code: r.join_code })
    toast.success('Código nuevo generado')
  }
  const joinUrl = `${window.location.origin}/unirme?codigo=${form.join_code}`

  return (
    <div>
      <div className="mb-5 flex justify-end"><Button icon={Save} onClick={save} loading={saving}>Guardar cambios</Button></div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Datos del gimnasio" icon={Building2} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre"><Input value={form.name} onChange={set('name')} /></Field>
            <Field label="Razón social"><Input value={form.legal_name} onChange={set('legal_name')} /></Field>
            <Field label="RUC / identificación fiscal"><Input value={form.tax_id} onChange={set('tax_id')} /></Field>
            <Field label="Correo de contacto"><Input type="email" value={form.email} onChange={set('email')} /></Field>
            <Field label="Teléfono"><Input value={form.phone} onChange={set('phone')} /></Field>
            <Field label="WhatsApp"><Input value={form.whatsapp} onChange={set('whatsapp')} /></Field>
            <Field label="Dirección" className="sm:col-span-2"><Input value={form.address} onChange={set('address')} /></Field>
            <Field label="Ciudad"><Input value={form.city} onChange={set('city')} /></Field>
            <Field label="País"><Input value={form.country} onChange={set('country')} /></Field>
            <Field label="Horario de atención" className="sm:col-span-2"><Input value={form.opening_hours} onChange={set('opening_hours')} placeholder="Lun a Vie 6:00–22:00" /></Field>
            <Field label="Zona horaria"><Select value={form.timezone} onChange={set('timezone')}>{ZONES.map((z) => <option key={z}>{z}</option>)}</Select></Field>
            <Field label="Moneda"><Select value={form.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          </div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Color de marca" subtitle="Se usa en toda la app de tus socios." icon={Palette} />
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => <button key={c} onClick={() => setForm({ ...form, brand_color: c })} className={`h-9 w-9 rounded-full ring-offset-2 ring-offset-ink-900 ${form.brand_color === c ? 'ring-2 ring-white' : ''}`} style={{ background: c }} aria-label={c} />)}
            </div>
            <Field label="Personalizado" className="mt-4"><Input value={form.brand_color} onChange={set('brand_color')} /></Field>
          </Card>
          <Card>
            <CardHeader title="Código para socios" subtitle="Tus socios crean su cuenta con este código." icon={KeyRound} />
            <p className="rounded-xl border border-dashed border-brand/50 bg-brand/10 py-4 text-center num text-4xl font-bold tracking-[.3em] text-white">{form.join_code}</p>
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" icon={Copy} onClick={() => navigator.clipboard?.writeText(joinUrl).then(() => toast.success('Enlace copiado'))}>Copiar enlace</Button>
              <Button variant="ghost" size="sm" icon={RefreshCw} onClick={regenerate}>Cambiar código</Button>
            </div>
            <div className="mt-4"><Toggle checked={form.allow_self_signup} onChange={(v) => setForm({ ...form, allow_self_signup: v })} label="Permitir registro con código" /></div>
          </Card>
          <Card>
            <CardHeader title="Control de acceso" icon={ShieldCheck} />
            <div className="space-y-4">
              <Toggle checked={form.checkin_requires_membership} onChange={(v) => setForm({ ...form, checkin_requires_membership: v })} label="Pedir membresía vigente" description="Recepción avisa si la membresía venció o se acabaron las visitas." />
              <Field label="Avisar vencimientos con (días)"><Input type="number" min="1" max="30" value={form.expiring_notice_days} onChange={set('expiring_notice_days')} /></Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Tienda y club VIP" icon={Crown} />
            <div className="space-y-4">
              <Toggle checked={form.store_enabled} onChange={(v) => setForm({ ...form, store_enabled: v })} label="Tienda en la app de socios" description="Los socios reservan productos y pagan al retirarlos en recepción." />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Descuento VIP en la tienda (%)"><Input type="number" min="0" max="100" value={form.vip_store_discount} onChange={set('vip_store_discount')} /></Field>
                <Field label="Pases de invitado VIP por mes"><Input type="number" min="0" max="20" value={form.vip_guest_passes} onChange={set('vip_guest_passes')} /></Field>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function GymSettings() {
  const can = useCan()
  const tabs = [
    can('settings.manage') && { value: 'general', label: 'Gimnasio' },
    can('branches.manage') && { value: 'branches', label: 'Sedes' },
    can('settings.manage') && { value: 'permissions', label: 'Roles y permisos' },
  ].filter(Boolean)
  const wanted = { sedes: 'branches', permisos: 'permissions' }[new URLSearchParams(window.location.search).get('tab')]
  const [tab, setTab] = useState(tabs.find((t) => t.value === wanted)?.value || tabs[0]?.value)
  return (
    <div>
      <PageHeader title="Ajustes" subtitle="Datos del gimnasio, sedes y qué puede hacer cada rol." />
      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'general' && <GeneralSettings />}
      {tab === 'branches' && <BranchesSettings />}
      {tab === 'permissions' && <PermissionsSettings />}
    </div>
  )
}
