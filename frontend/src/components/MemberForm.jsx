import { useState } from 'react'
import toast from 'react-hot-toast'
import api, { errorMessage } from '../lib/api'
import { useApi } from '../lib/useApi'
import { ROLE_LABEL } from '../lib/format'
import { useBranch, useRole } from '../store/session'
import { cx } from '../lib/format'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'

const EMPTY = {
  first_name: '', last_name: '', email: '', phone: '', id_number: '', birth_date: '', gender: '', trainer_id: '',
  emergency_contact: '', emergency_phone: '', medical_notes: '', goals: '', notes: '', role: 'member', weekly_goal: 3,
  height_cm: '', home_branch_id: '', branch_ids: [],
}

export default function MemberForm({ open, onClose, member, onSaved, team = false }) {
  const { isOwner } = useRole()
  const { branch: currentBranch, branches } = useBranch()
  const { data: staff } = useApi(open ? '/gym/members/' : null, { team: 1, page_size: 100 })
  const initial = member
    ? {
        ...EMPTY,
        ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, member[k] ?? EMPTY[k]])),
        first_name: member.user.first_name, last_name: member.user.last_name, email: member.user.email, phone: member.user.phone,
        trainer_id: member.trainer?.id || '',
        home_branch_id: member.home_branch?.id || '',
        branch_ids: (member.branches || []).map((b) => b.id),
        height_cm: member.height_cm || '',
      }
    : { ...EMPTY, role: team ? 'trainer' : 'member', home_branch_id: currentBranch?.id || branches.find((b) => b.is_main)?.id || '' }
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const err = (k) => errors[k]?.[0]

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const body = {
      ...form, trainer_id: form.trainer_id || null, birth_date: form.birth_date || null,
      home_branch_id: form.home_branch_id || null, height_cm: form.height_cm || null,
    }
    if (!team) delete body.branch_ids
    if (member && !body.email) delete body.email
    try {
      const { data } = member ? await api.patch(`/gym/members/${member.id}/`, body) : await api.post('/gym/members/', body)
      toast.success(member ? 'Cambios guardados' : `${data.user.full_name} ya está registrado`)
      onSaved?.(data)
      onClose()
    } catch (e2) {
      setErrors(e2.response?.data?.details || {})
      toast.error(errorMessage(e2))
    } finally {
      setSaving(false)
    }
  }

  const roles = team ? (isOwner ? ['trainer', 'reception', 'admin', 'owner'] : ['trainer', 'reception']) : null
  const toggleBranch = (id) => setForm({ ...form, branch_ids: form.branch_ids.includes(id) ? form.branch_ids.filter((x) => x !== id) : [...form.branch_ids, id] })
  return (
    <Modal open={open} onClose={onClose} size="lg" title={member ? 'Editar ficha' : team ? 'Agregar al equipo' : 'Nuevo socio'}
      subtitle={!member && 'Con correo le enviaremos un enlace para crear su contraseña. Sin correo, igual queda registrado.'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={saving}>{member ? 'Guardar' : 'Registrar'}</Button></>}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={err('first_name')}><Input required value={form.first_name} onChange={set('first_name')} /></Field>
          <Field label="Apellido"><Input value={form.last_name} onChange={set('last_name')} /></Field>
          <Field label="Correo" error={err('email')}><Input type="email" value={form.email} onChange={set('email')} placeholder="opcional" /></Field>
          <Field label="Teléfono / WhatsApp"><Input value={form.phone} onChange={set('phone')} /></Field>
        </div>
        {roles && (
          <Field label="Rol" error={err('role')}>
            <Select value={form.role} onChange={set('role')}>{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
          </Field>
        )}
        {team && branches.length > 1 && form.role !== 'owner' && (
          <div>
            <span className="label">Sedes donde trabaja</span>
            <div className="flex flex-wrap gap-2">
              {branches.map((b) => (
                <button key={b.id} type="button" onClick={() => toggleBranch(b.id)} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold transition', form.branch_ids.includes(b.id) ? 'bg-ink-100 text-ink-950' : 'bg-white/[0.05] text-ink-400 hover:text-white')}>{b.name}</button>
              ))}
            </div>
            <span className="mt-1 block text-xs text-ink-500">Sin marcar ninguna, trabaja en todas.</span>
          </div>
        )}
        {!team && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Cédula / documento"><Input value={form.id_number} onChange={set('id_number')} /></Field>
              <Field label="Nacimiento"><Input type="date" value={form.birth_date || ''} onChange={set('birth_date')} /></Field>
              <Field label="Género">
                <Select value={form.gender} onChange={set('gender')}>
                  <option value="">Sin especificar</option><option value="female">Femenino</option><option value="male">Masculino</option><option value="other">Otro</option>
                </Select>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {branches.length > 0 && (
                <Field label="Sede">
                  <Select value={form.home_branch_id} onChange={set('home_branch_id')}>
                    <option value="">Sin sede</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </Select>
                </Field>
              )}
              <Field label="Estatura (cm)" hint="Para calcular el IMC."><Input type="number" min="100" max="230" step="0.5" value={form.height_cm} onChange={set('height_cm')} /></Field>
              <Field label="Entrenador asignado">
                <Select value={form.trainer_id} onChange={set('trainer_id')}>
                  <option value="">Sin asignar</option>
                  {(staff?.results || []).map((s) => <option key={s.id} value={s.id}>{s.user.full_name}</option>)}
                </Select>
              </Field>
              <Field label="Entrenos por semana (meta)"><Input type="number" min="1" max="7" value={form.weekly_goal} onChange={set('weekly_goal')} /></Field>
              <Field label="Contacto de emergencia"><Input value={form.emergency_contact} onChange={set('emergency_contact')} /></Field>
              <Field label="Teléfono de emergencia"><Input value={form.emergency_phone} onChange={set('emergency_phone')} /></Field>
            </div>
            <Field label="Lesiones o notas médicas"><Textarea value={form.medical_notes} onChange={set('medical_notes')} rows={2} /></Field>
            <Field label="Objetivos"><Textarea value={form.goals} onChange={set('goals')} rows={2} /></Field>
            <Field label="Notas internas" hint="Solo las ve el equipo."><Textarea value={form.notes} onChange={set('notes')} rows={2} /></Field>
          </>
        )}
      </form>
    </Modal>
  )
}
