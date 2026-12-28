import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { FileCheck2 } from 'lucide-react'
import api, { errorMessage } from '../lib/api'
import { money } from '../lib/format'
import { Button, Field, Input, Modal, Select } from './ui'

const ID_TYPES = [['07', 'Consumidor final'], ['05', 'Cédula'], ['04', 'RUC'], ['06', 'Pasaporte']]

/** Emite una factura (ambiente de pruebas) para una venta de la tienda o un pago de membresía. */
export default function InvoiceModal({ open, onClose, source, total, onDone }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({ customer_id_type: '07' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const key = source ? `${source.kind}-${source.id}` : ''

  useEffect(() => {
    if (!open || !source) return
    setErrors({})
    api.get('/invoices/prefill/', { params: { [source.kind]: source.id } }).then((r) => {
      const d = r.data
      setForm(Number(total) > 50 || d.customer_id ? d : { ...d, customer_id_type: '07' })
    }).catch(() => setForm({ customer_id_type: '07' }))
  }, [open, key])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const final = form.customer_id_type === '07'

  const submit = async () => {
    setSaving(true)
    setErrors({})
    try {
      const { data } = await api.post('/invoices/', { [source.kind]: source.id, ...form })
      toast.success(data.status === 'authorized' ? `Factura ${data.number} autorizada en pruebas` : `Factura ${data.number} emitida`)
      onDone?.(data)
      onClose()
      navigate(`/facturas/${data.id}`)
    } catch (e) {
      setErrors(e.response?.data?.details || {})
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Emitir factura" subtitle={`Total ${money(total)} · ambiente de pruebas, no se envía al SRI`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button icon={FileCheck2} loading={saving} onClick={submit}>Emitir factura</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de identificación" className="sm:col-span-2">
          <Select value={form.customer_id_type} onChange={set('customer_id_type')}>
            {ID_TYPES.map(([v, l]) => <option key={v} value={v} disabled={v === '07' && Number(total) > 50}>{l}{v === '07' && Number(total) > 50 ? ' (solo hasta $50)' : ''}</option>)}
          </Select>
        </Field>
        {!final && (
          <>
            <Field label={form.customer_id_type === '04' ? 'RUC' : form.customer_id_type === '06' ? 'Pasaporte' : 'Cédula'} error={errors.customer_id?.[0]}>
              <Input value={form.customer_id || ''} onChange={set('customer_id')} inputMode={form.customer_id_type === '06' ? 'text' : 'numeric'} />
            </Field>
            <Field label="Nombre o razón social" error={errors.customer_name?.[0]}><Input value={form.customer_name || ''} onChange={set('customer_name')} /></Field>
            <Field label="Correo" error={errors.customer_email?.[0]}><Input type="email" value={form.customer_email || ''} onChange={set('customer_email')} /></Field>
            <Field label="Teléfono"><Input value={form.customer_phone || ''} onChange={set('customer_phone')} /></Field>
            <Field label="Dirección" className="sm:col-span-2"><Input value={form.customer_address || ''} onChange={set('customer_address')} /></Field>
          </>
        )}
        {final && <p className="text-sm text-ink-400 sm:col-span-2">Sale a nombre de CONSUMIDOR FINAL. El SRI lo permite solo hasta $50.</p>}
        {errors.customer_id && final && <p className="text-sm text-red-300 sm:col-span-2">{errors.customer_id[0]}</p>}
      </div>
    </Modal>
  )
}
