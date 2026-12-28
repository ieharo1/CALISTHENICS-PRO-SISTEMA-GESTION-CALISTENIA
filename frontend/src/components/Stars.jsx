import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Star } from 'lucide-react'
import api, { errorMessage } from '../lib/api'
import { cx } from '../lib/format'
import { Button, Field, Modal, Textarea } from './ui'

/** Estrellas de solo lectura, con promedio y cantidad opcionales. */
export function Stars({ value, count, size = 'sm', className }) {
  const px = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5'
  if (!value) return null
  return (
    <span className={cx('inline-flex items-center gap-1', className)} aria-label={`${value} de 5 estrellas`}>
      <span className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cx(px, i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-ink-600')} />
        ))}
      </span>
      <span className="text-xs font-semibold text-ink-300">{Number(value).toFixed(1)}</span>
      {count !== undefined && <span className="text-xs text-ink-500">({count})</span>}
    </span>
  )
}

/** Selector de 1 a 5 estrellas. */
export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0)
  const labels = ['', 'Mala', 'Regular', 'Buena', 'Muy buena', 'Excelente']
  const shown = hover || value
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-1.5" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" aria-label={`${i} estrellas`} onMouseEnter={() => setHover(i)} onClick={() => onChange(i)} className="transition active:scale-90">
            <Star className={cx('h-10 w-10', i <= shown ? 'fill-amber-400 text-amber-400' : 'text-ink-600')} strokeWidth={1.5} />
          </button>
        ))}
      </div>
      <p className="h-5 text-sm font-semibold text-amber-300">{labels[shown]}</p>
    </div>
  )
}

/** Modal para calificar una clase, un entrenador o un producto. */
export function RateModal({ open, onClose, target, targetId, name, current, onDone }) {
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (open) { setStars(current?.stars || 0); setComment(current?.comment || '') } }, [open, targetId])
  const save = async () => {
    if (!stars) return toast.error('Elige de 1 a 5 estrellas.')
    setSaving(true)
    try {
      await api.post('/ratings/', { target, target_id: targetId, stars, comment })
      toast.success('¡Gracias por tu calificación!')
      onDone?.(); onClose()
    } catch (e) { toast.error(errorMessage(e)) } finally { setSaving(false) }
  }
  const what = { class: 'la clase', trainer: 'a', product: 'el producto' }[target]
  return (
    <Modal open={open} onClose={onClose} size="sm" title={current ? 'Cambiar calificación' : 'Calificar'} subtitle={`${what} ${name}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={save}>Enviar</Button></>}>
      <div className="space-y-4">
        <StarInput value={stars} onChange={setStars} />
        <Field label="Comentario (opcional)"><Textarea rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="¿Qué te gustó o qué mejorarías?" /></Field>
      </div>
    </Modal>
  )
}
