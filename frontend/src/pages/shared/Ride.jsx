import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Ban, Download, Printer, RefreshCw } from 'lucide-react'
import api, { errorMessage } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { date, money } from '../../lib/format'
import { useCan } from '../../store/session'
import { Badge, Button, Field, Modal, Skeleton, Textarea } from '../../components/ui'
import Barcode128 from '../../components/Barcode128'
import { INVOICE_TONE, TestModeBanner } from '../staff/Invoicing'

function Row({ label, children }) {
  return <div className="flex gap-2"><dt className="w-40 shrink-0 font-semibold text-neutral-500">{label}</dt><dd className="min-w-0 break-words text-neutral-900">{children}</dd></div>
}

/** RIDE: representación impresa de la factura electrónica. */
export default function Ride() {
  const { id } = useParams()
  const navigate = useNavigate()
  const can = useCan()
  const { data: inv, setData } = useApi(`/invoices/${id}/`)
  const [voiding, setVoiding] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  if (!inv) return <Skeleton className="h-[80vh]" />
  const manage = can('invoices.manage')

  const downloadXml = async () => {
    const res = await api.get(`/invoices/${id}/xml/`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url; a.download = `factura-${inv.number}.xml`; a.click()
    URL.revokeObjectURL(url)
  }
  const act = async (fn, ok) => {
    setBusy(true)
    try { const { data } = await fn(); setData({ ...inv, ...data }); toast.success(ok); setVoiding(false) } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  const iss = inv.issuer || {}
  const taxedLabel = `Subtotal ${Number(inv.tax_rate)} %`

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>Volver</Button>
        <Badge tone={INVOICE_TONE[inv.status]} dot>{inv.status_display}</Badge>
        <div className="ml-auto flex flex-wrap gap-2">
          {manage && inv.status === 'rejected' && <Button variant="secondary" icon={RefreshCw} loading={busy} onClick={() => act(() => api.post(`/invoices/${id}/authorize/`), 'Autorización simulada')}>Reintentar autorización</Button>}
          <Button variant="secondary" icon={Download} onClick={downloadXml}>XML</Button>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
          {manage && inv.status !== 'voided' && <Button variant="danger" icon={Ban} onClick={() => setVoiding(true)}>Anular</Button>}
        </div>
      </div>
      <TestModeBanner className="print:hidden" />
      {inv.messages?.length > 0 && inv.status === 'rejected' && (
        <ul className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-200 print:hidden">{inv.messages.map((m) => <li key={m}>• {m}</li>)}</ul>
      )}

      <article className="relative mx-auto max-w-[860px] overflow-hidden rounded-card bg-white p-6 text-[12px] leading-relaxed text-neutral-900 shadow-2xl sm:p-10 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        {inv.status === 'voided' && <div className="pointer-events-none absolute inset-0 grid place-items-center"><span className="-rotate-12 rounded-xl border-4 border-red-500/60 px-6 py-2 font-display text-6xl font-bold text-red-500/60">ANULADA</span></div>}
        <div className="pointer-events-none absolute right-5 top-3 rotate-3 rounded-lg border-2 bg-white border-sky-500/50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-600/80">Pruebas · sin validez</div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-3">
            <p className="font-display text-3xl font-bold leading-none text-neutral-900">{iss.trade_name || iss.legal_name}</p>
            <dl className="space-y-1.5 rounded-xl border border-neutral-200 p-4">
              <Row label="Razón social">{iss.legal_name}</Row>
              <Row label="Dirección matriz">{iss.address}</Row>
              {iss.branch_address && <Row label="Dirección sucursal">{iss.branch_address}</Row>}
              {iss.special_taxpayer && <Row label="Contribuyente especial">{iss.special_taxpayer}</Row>}
              <Row label="Obligado a llevar contabilidad">{iss.keep_accounting ? 'SÍ' : 'NO'}</Row>
              {iss.rimpe && <Row label="Régimen">{iss.rimpe}</Row>}
            </dl>
          </div>
          <dl className="space-y-1.5 rounded-xl border border-neutral-200 p-4">
            <Row label="RUC">{iss.ruc}</Row>
            <p className="pt-1 font-display text-2xl font-bold">FACTURA</p>
            <Row label="No.">{inv.number}</Row>
            <Row label="Número de autorización"><span className="font-mono text-[11px]">{inv.authorization_number || '—'}</span></Row>
            <Row label="Fecha de autorización">{inv.authorized_at ? new Date(inv.authorized_at).toLocaleString('es-EC') : '—'}</Row>
            <Row label="Ambiente">PRUEBAS</Row>
            <Row label="Emisión">NORMAL</Row>
            <div className="pt-2">
              <p className="font-semibold text-neutral-500">Clave de acceso</p>
              <Barcode128 value={inv.access_key} className="mt-1 h-12 w-full text-neutral-900" />
              <p className="mt-1 break-all text-center font-mono text-[10.5px] tracking-wider">{inv.access_key}</p>
            </div>
          </dl>
        </div>
        <dl className="mt-5 grid gap-1.5 rounded-xl border border-neutral-200 p-4 sm:grid-cols-2">
          <Row label="Razón social / Nombres">{inv.customer_name}</Row>
          <Row label="Identificación">{inv.customer_id}</Row>
          <Row label="Fecha de emisión">{date(inv.issue_date, { day: '2-digit', month: '2-digit', year: 'numeric' })}</Row>
          {inv.customer_address && <Row label="Dirección">{inv.customer_address}</Row>}
        </dl>
        <table className="mt-5 w-full border-collapse text-left">
          <thead><tr className="bg-neutral-100 text-[11px] text-neutral-600">
            <th className="border border-neutral-200 px-2 py-1.5">Código</th><th className="border border-neutral-200 px-2 py-1.5 text-right">Cant.</th>
            <th className="border border-neutral-200 px-2 py-1.5">Descripción</th><th className="border border-neutral-200 px-2 py-1.5 text-right">Precio unitario</th>
            <th className="border border-neutral-200 px-2 py-1.5 text-right">Descuento</th><th className="border border-neutral-200 px-2 py-1.5 text-right">Precio total</th>
          </tr></thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i}>
                <td className="border border-neutral-200 px-2 py-1.5">{l.code}</td>
                <td className="border border-neutral-200 px-2 py-1.5 text-right">{Number(l.quantity).toFixed(2)}</td>
                <td className="border border-neutral-200 px-2 py-1.5">{l.description}</td>
                <td className="border border-neutral-200 px-2 py-1.5 text-right">{Number(l.unit_price).toFixed(2)}</td>
                <td className="border border-neutral-200 px-2 py-1.5 text-right">{Number(l.discount).toFixed(2)}</td>
                <td className="border border-neutral-200 px-2 py-1.5 text-right">{Number(l.subtotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_300px]">
          <div className="space-y-3">
            <dl className="space-y-1.5 rounded-xl border border-neutral-200 p-4">
              <p className="font-semibold text-neutral-500">Información adicional</p>
              {inv.customer_email && <Row label="Email">{inv.customer_email}</Row>}
              {inv.customer_phone && <Row label="Teléfono">{inv.customer_phone}</Row>}
              {inv.source && <Row label="Origen">{inv.source.label}</Row>}
            </dl>
            <dl className="rounded-xl border border-neutral-200 p-4"><Row label="Forma de pago">{inv.payment_code} · {inv.payment_display}</Row><Row label="Valor">{money(inv.total)}</Row></dl>
          </div>
          <dl className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200">
            {[[taxedLabel, inv.subtotal_taxed], ['Subtotal 0 %', inv.subtotal_0], ['Subtotal sin impuestos', Number(inv.subtotal_taxed) + Number(inv.subtotal_0)], ['Total descuento', inv.discount], [`IVA ${Number(inv.tax_rate)} %`, inv.tax]].map(([l, v]) => (
              <div key={l} className="flex justify-between px-3 py-1.5"><dt className="text-neutral-500">{l}</dt><dd>{Number(v).toFixed(2)}</dd></div>
            ))}
            <div className="flex justify-between bg-neutral-900 px-3 py-2 text-white"><dt className="font-semibold">VALOR TOTAL</dt><dd className="font-display text-xl font-bold">{Number(inv.total).toFixed(2)}</dd></div>
          </dl>
        </div>
        {inv.status === 'voided' && <p className="mt-4 text-red-600">Anulada: {inv.void_reason}</p>}
      </article>

      <Modal open={voiding} onClose={() => setVoiding(false)} title={`Anular factura ${inv.number}`} subtitle="En producción haría falta una nota de crédito. Aquí solo se marca como anulada."
        footer={<><Button variant="ghost" onClick={() => setVoiding(false)}>Volver</Button><Button variant="danger" loading={busy} onClick={() => act(() => api.post(`/invoices/${id}/void/`, { reason }), 'Factura anulada')}>Anular factura</Button></>}>
        <Field label="Motivo"><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
    </div>
  )
}
