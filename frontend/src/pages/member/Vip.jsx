import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import { Check, Crown, Gift, ShoppingBag, Ticket, Trash2 } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { date, money, shortDate } from '../../lib/format'
import { Badge, Button, Card, CardHeader, Field, IconButton, Input, Modal, PageHeader, PageLoader } from '../../components/ui'

function PassQr({ code }) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) QRCode.toCanvas(ref.current, code, { width: 200, margin: 1, color: { dark: '#0F131A', light: '#F2F0EA' } }) }, [code])
  return <canvas ref={ref} className="mx-auto rounded-2xl" aria-label={`Código QR del pase ${code}`} />
}

export default function Vip() {
  const { data, reload } = useApi('/vip/')
  const [creating, setCreating] = useState(false)
  const [showing, setShowing] = useState(null)
  const [form, setForm] = useState({ guest_name: '', guest_id_number: '', date: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  if (!data) return <PageLoader />

  const create = async () => {
    setSaving(true); setErrors({})
    try {
      const { data: gp } = await api.post('/vip/guest-passes/', form)
      toast.success(`Pase para ${gp.guest_name} listo`)
      setCreating(false); setShowing(gp); setForm({ guest_name: '', guest_id_number: '', date: '' }); reload()
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const remove = async (gp) => {
    try { await api.delete(`/vip/guest-passes/${gp.id}/`); toast.success('Pase anulado'); reload() } catch (e) { toast.error(errorMessage(e)) }
  }

  if (!data.is_vip) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <PageHeader title="Club VIP" subtitle="Beneficios para los socios con plan VIP." />
        <div className="relative overflow-hidden rounded-hero bg-gradient-to-br from-amber-200 via-amber-400 to-amber-700 p-7 text-ink-950">
          <Crown className="absolute -right-6 -top-6 h-40 w-40 opacity-20" />
          <p className="font-display text-4xl font-bold leading-none">Hazte VIP</p>
          <p className="mt-2 max-w-sm text-sm font-medium">Descuento en la tienda, pases para traer a tus amigos y productos exclusivos.</p>
        </div>
        {data.upgrade.map((p) => (
          <Card key={p.id}>
            <div className="flex items-end justify-between gap-3">
              <div><p className="font-display text-2xl font-bold text-white">{p.name}</p><p className="text-sm text-ink-400">{p.duration_days} días</p></div>
              <p className="num text-4xl text-white">{money(p.price)}</p>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-ink-200">{p.perks.map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-amber-300" />{x}</li>)}</ul>
          </Card>
        ))}
        <p className="text-center text-sm text-ink-400">Pídelo en recepción cuando renueves tu membresía.</p>
      </div>
    )
  }

  const left = Math.max(0, data.guest_passes.allowance - data.guest_passes.used)
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Club VIP" subtitle={`${data.plan.name}, vigente hasta el ${shortDate(data.plan.end_date)}.`} />
      <div className="relative overflow-hidden rounded-hero bg-gradient-to-br from-amber-200 via-amber-400 to-amber-700 p-7 text-ink-950">
        <Crown className="absolute -bottom-10 -right-10 h-44 w-44 opacity-[0.12]" />
        <p className="flex items-center gap-2 text-sm font-bold"><Crown className="h-4 w-4" />Socio VIP</p>
        <div className="mt-5 grid grid-cols-3 gap-4">
          <div><p className="num text-5xl leading-none">{data.store_discount}%</p><p className="mt-1 text-xs font-semibold">en la tienda</p></div>
          <div><p className="num text-5xl leading-none">{left}</p><p className="mt-1 text-xs font-semibold">pases de invitado este mes</p></div>
          <div><p className="num text-5xl leading-none">{data.vip_products}</p><p className="mt-1 text-xs font-semibold">productos exclusivos</p></div>
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader icon={Gift} title="Tus beneficios" />
          <ul className="mt-4 space-y-2.5 text-sm text-ink-200">{data.plan.perks.map((x) => <li key={x} className="flex gap-2.5"><Check className="h-4 w-4 shrink-0 text-amber-300" />{x}</li>)}</ul>
          <Link to="/catalogo" className="mt-5 inline-flex"><Button variant="secondary" icon={ShoppingBag}>Ver la tienda con tu descuento</Button></Link>
        </Card>
        <Card>
          <CardHeader icon={Ticket} title="Pases de invitado" subtitle={`${data.guest_passes.used} de ${data.guest_passes.allowance} usados este mes`}
            action={left > 0 ? <Button size="sm" onClick={() => setCreating(true)}>Invitar</Button> : null} />
          {data.passes.length === 0 ? <p className="mt-4 text-sm text-ink-500">Trae a un amigo a entrenar contigo: crea un pase y muéstraselo a recepción.</p> : (
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {data.passes.map((gp) => (
                <li key={gp.id} className="flex items-center gap-3 py-2.5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setShowing(gp)}>
                    <p className="truncate text-sm font-semibold text-white">{gp.guest_name}</p>
                    <p className="text-xs text-ink-500">{date(gp.date, { weekday: 'long', day: 'numeric', month: 'short' })} · {gp.code}</p>
                  </button>
                  {gp.used_at ? <Badge tone="green">Usado</Badge> : <IconButton icon={Trash2} label="Anular pase" onClick={() => remove(gp)} />}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Modal open={creating} onClose={() => setCreating(false)} title="Invitar a un amigo" subtitle="El pase vale para el día que elijas."
        footer={<><Button variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button><Button loading={saving} onClick={create}>Crear pase</Button></>}>
        <div className="grid gap-4">
          <Field label="Nombre del invitado" error={errors.guest_name?.[0]}><Input value={form.guest_name} onChange={(e) => setForm({ ...form, guest_name: e.target.value })} /></Field>
          <Field label="Cédula (opcional)"><Input value={form.guest_id_number} onChange={(e) => setForm({ ...form, guest_id_number: e.target.value })} /></Field>
          <Field label="Día" error={errors.date?.[0]}><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        </div>
      </Modal>
      <Modal open={!!showing} onClose={() => setShowing(null)} title={`Pase de ${showing?.guest_name ?? ''}`} subtitle={showing ? `Para el ${date(showing.date)}` : ''}>
        {showing && <div className="space-y-3 text-center"><PassQr code={showing.code} /><p className="num text-3xl tracking-widest text-white">{showing.code}</p><p className="text-sm text-ink-400">Que lo muestre en recepción el día del pase.</p></div>}
      </Modal>
    </div>
  )
}
