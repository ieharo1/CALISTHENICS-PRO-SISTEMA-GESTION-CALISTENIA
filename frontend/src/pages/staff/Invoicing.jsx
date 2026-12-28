import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FileText, FlaskConical, Save, ShieldCheck } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi, useDebounced } from '../../lib/useApi'
import { cx, money, shortDate } from '../../lib/format'
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageHeader, Pagination, SearchBox, Select, Skeleton, Tabs, Toggle } from '../../components/ui'

export const INVOICE_TONE = { authorized: 'green', signed: 'blue', rejected: 'red', voided: 'gray' }

export function TestModeBanner({ className }) {
  return (
    <div className={cx('flex items-start gap-3 rounded-2xl border border-sky-400/20 bg-sky-500/[0.07] px-4 py-3 text-sm text-sky-100', className)}>
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
      <p><span className="font-semibold">Ambiente de pruebas.</span> Las facturas se arman y se firman con un certificado de prueba, y la autorización es simulada. Nada se envía al SRI y no tienen validez tributaria.</p>
    </div>
  )
}

function SettingsForm() {
  const { data, setData } = useApi('/invoices/settings/')
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (data) setForm(data) }, [data])
  if (!form) return <Skeleton className="h-96" />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = async () => {
    setSaving(true); setErrors({})
    try {
      const { data: d } = await api.put('/invoices/settings/', form)
      setData(d); toast.success('Datos de facturación guardados')
    } catch (e) { setErrors(e.response?.data?.details || {}); toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader icon={ShieldCheck} title="Datos del emisor" subtitle="Tal como constan en el RUC del gimnasio." />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Toggle checked={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} label="Facturación electrónica activa" description="Permite emitir facturas desde la tienda y desde los pagos de membresías." /></div>
          <Field label="RUC" error={errors.ruc?.[0]}><Input value={form.ruc} onChange={set('ruc')} inputMode="numeric" maxLength={13} /></Field>
          <Field label="Régimen"><Select value={form.rimpe} onChange={set('rimpe')}><option value="">General</option><option value="emprendedor">RIMPE emprendedor</option><option value="negocio_popular">RIMPE negocio popular</option></Select></Field>
          <Field label="Razón social" error={errors.legal_name?.[0]}><Input value={form.legal_name} onChange={set('legal_name')} /></Field>
          <Field label="Nombre comercial"><Input value={form.trade_name} onChange={set('trade_name')} /></Field>
          <Field label="Dirección matriz" error={errors.head_office_address?.[0]} className="sm:col-span-2"><Input value={form.head_office_address} onChange={set('head_office_address')} /></Field>
          <Field label="Establecimiento" error={errors.establishment?.[0]}><Input value={form.establishment} onChange={set('establishment')} maxLength={3} /></Field>
          <Field label="Punto de emisión" error={errors.emission_point?.[0]}><Input value={form.emission_point} onChange={set('emission_point')} maxLength={3} /></Field>
          <Field label="Próximo secuencial" error={errors.next_sequential?.[0]}><Input type="number" min="1" value={form.next_sequential} onChange={set('next_sequential')} /></Field>
          <Field label="IVA de las membresías" hint="El precio de los planes ya incluye este IVA."><Select value={String(Number(form.membership_tax_rate))} onChange={set('membership_tax_rate')}><option value="15">15 %</option><option value="0">0 %</option></Select></Field>
          <Field label="Contribuyente especial (resolución)"><Input value={form.special_taxpayer} onChange={set('special_taxpayer')} /></Field>
          <div className="sm:col-span-2"><Toggle checked={form.keep_accounting} onChange={(v) => setForm({ ...form, keep_accounting: v })} label="Obligado a llevar contabilidad" /></div>
        </div>
        <div className="mt-6 flex justify-end"><Button icon={Save} loading={saving} onClick={save}>Guardar datos</Button></div>
      </Card>
      <div className="space-y-4">
        <TestModeBanner />
        <Card>
          <CardHeader title="Estado" />
          {data.problems.length === 0 ? <p className="mt-3 text-sm text-emerald-300">Todo listo para emitir facturas de prueba.</p> : (
            <ul className="mt-3 space-y-2 text-sm text-amber-200">{data.problems.map((p) => <li key={p}>• {p}</li>)}</ul>
          )}
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-400">Ambiente</dt><dd className="text-white">{data.environment_display}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-400">Próxima factura</dt><dd className="text-white">{data.establishment}-{data.emission_point}-{String(data.next_sequential).padStart(9, '0')}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-ink-500">Para facturar de verdad hace falta el certificado de firma electrónica (.p12) del gimnasio y conectar los servicios web del SRI. Este sistema no lo hace.</p>
        </Card>
      </div>
    </div>
  )
}

function InvoiceList() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const ds = useDebounced(search)
  const { data } = useApi('/invoices/', { status: status || undefined, page, search: ds || undefined })
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1) }} tabs={[{ value: '', label: 'Todas' }, { value: 'authorized', label: 'Autorizadas' }, { value: 'rejected', label: 'Rechazadas' }, { value: 'voided', label: 'Anuladas' }]} />
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Número, cliente o identificación" className="sm:w-80" />
      </div>
      {!data ? <Skeleton className="h-80" /> : data.results.length === 0 ? (
        <Empty icon={FileText} title="Aún no hay facturas" text="Emítelas desde una venta de la tienda o desde un pago de membresía." />
      ) : (
        <Card pad={false} className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-ink-500"><tr className="border-b border-white/[0.06]">
              <th className="px-5 py-3 font-medium">Número</th><th className="px-3 py-3 font-medium">Cliente</th><th className="px-3 py-3 font-medium">Origen</th>
              <th className="px-3 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Estado</th><th className="px-5 py-3 text-right font-medium">Total</th>
            </tr></thead>
            <tbody className="divide-y divide-white/[0.05]">
              {data.results.map((i) => (
                <tr key={i.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3"><Link to={`/facturas/${i.id}`} className="font-semibold text-white hover:text-brand">{i.number}</Link></td>
                  <td className="px-3 py-3"><p className="text-ink-100">{i.customer_name}</p><p className="text-xs text-ink-500">{i.id_type_display} {i.customer_id_type !== '07' ? i.customer_id : ''}</p></td>
                  <td className="px-3 py-3 text-ink-400">{i.source?.label}</td>
                  <td className="px-3 py-3 text-ink-400">{shortDate(i.issue_date)}</td>
                  <td className="px-3 py-3"><Badge tone={INVOICE_TONE[i.status]} dot>{i.status_display}</Badge></td>
                  <td className="num px-5 py-3 text-right text-lg text-white">{money(i.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {data && <Pagination page={page} count={data.count} onChange={setPage} />}
    </div>
  )
}

export default function Invoicing() {
  const [tab, setTab] = useState('list')
  return (
    <div className="space-y-6">
      <PageHeader title="Facturación electrónica" subtitle="Facturas del SRI en ambiente de pruebas para la tienda y las membresías."
        actions={<Tabs value={tab} onChange={setTab} tabs={[{ value: 'list', label: 'Facturas' }, { value: 'settings', label: 'Datos del emisor' }]} />} />
      {tab === 'list' ? <><TestModeBanner /><InvoiceList /></> : <SettingsForm />}
    </div>
  )
}
