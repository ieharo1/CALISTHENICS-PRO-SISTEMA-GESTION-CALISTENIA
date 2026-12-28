import { useState } from 'react'
import toast from 'react-hot-toast'
import api, { errorMessage } from '../lib/api'
import { Button, Field, Input, Modal } from './ui'

const FIELDS = [
  ['weight_kg', 'Peso (kg)'], ['body_fat_pct', 'Grasa (%)'], ['muscle_mass_kg', 'Masa muscular (kg)'],
  ['waist_cm', 'Cintura (cm)'], ['chest_cm', 'Pecho (cm)'], ['hips_cm', 'Cadera (cm)'], ['arm_cm', 'Brazo (cm)'], ['thigh_cm', 'Muslo (cm)'],
]

export default function MeasurementForm({ open, onClose, memberId, onSaved, simple }) {
  const [form, setForm] = useState({ date: new Date().toLocaleDateString('en-CA') })
  const [saving, setSaving] = useState(false)
  const submit = async () => {
    setSaving(true)
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''))
      if (memberId) body.member_id = memberId
      await api.post('/measurements/', body)
      toast.success('Medición guardada')
      onSaved?.()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  const fields = simple ? FIELDS.slice(0, 1) : FIELDS
  return (
    <Modal open={open} onClose={onClose} title={simple ? 'Registrar peso' : 'Nueva evaluación física'} size={simple ? 'sm' : 'md'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        {fields.map(([k, label]) => (
          <Field key={k} label={label}>
            <Input type="number" step="0.1" min="0" inputMode="decimal" autoFocus={k === 'weight_kg'} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </Field>
        ))}
      </div>
    </Modal>
  )
}
