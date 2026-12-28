import toast from 'react-hot-toast'
import { Copy, MessageCircle } from 'lucide-react'
import { Button, Modal } from './ui'

/** Muestra el enlace de invitación para copiarlo o mandarlo por WhatsApp. */
export default function InviteLink({ data, onClose }) {
  if (!data) return null
  const { member, invitation } = data
  const name = member.user.first_name
  const text = `Hola ${name}, ya puedes entrar a tu gimnasio desde el celular. Crea tu contraseña aquí: ${invitation.url}`
  const digits = (member.user.phone || '').replace(/\D/g, '')
  const phone = digits.length === 10 && digits.startsWith('0') ? `593${digits.slice(1)}` : digits
  return (
    <Modal open onClose={onClose} title={`Invitación para ${name}`} subtitle="Con este enlace crea su contraseña. Vence en 14 días." size="sm"
      footer={<Button onClick={onClose}>Listo</Button>}>
      <div className="break-all rounded-xl border border-ink-700 bg-ink-850 p-3 font-mono text-xs text-ink-200">{invitation.url}</div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" icon={Copy} onClick={() => navigator.clipboard?.writeText(invitation.url).then(() => toast.success('Enlace copiado'))}>Copiar</Button>
        <a href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          <Button variant="secondary" icon={MessageCircle} className="w-full">WhatsApp</Button>
        </a>
      </div>
    </Modal>
  )
}
