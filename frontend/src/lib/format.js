const LOCALE = 'es-EC'

export function money(value, currency = 'USD') {
  const n = Number(value || 0)
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n)
}

export function parseDate(value) {
  if (!value) return null
  if (value instanceof Date) return value
  // fechas "AAAA-MM-DD" se leen como fecha local, no UTC
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(value)
}

export function date(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = parseDate(value)
  return d ? new Intl.DateTimeFormat(LOCALE, opts).format(d) : '—'
}

export const shortDate = (v) => date(v, { day: 'numeric', month: 'short' })
export const weekdayDate = (v) => date(v, { weekday: 'long', day: 'numeric', month: 'long' })
export const time = (v) => {
  const d = parseDate(v)
  return d ? new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(d) : '—'
}

export function relativeDays(days) {
  if (days === 0) return 'hoy'
  if (days === 1) return 'mañana'
  if (days === -1) return 'ayer'
  if (days > 1) return `en ${days} días`
  return `hace ${Math.abs(days)} días`
}

export function timeAgo(value) {
  const d = parseDate(value)
  if (!d) return '—'
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (mins < 1) return 'ahora'
  if (mins < 60) return `hace ${mins} min`
  const h = Math.round(mins / 60)
  if (h < 24) return `hace ${h} h`
  return date(d, { day: 'numeric', month: 'short' })
}

export function seconds(total) {
  const t = Math.max(0, Math.round(total))
  const m = Math.floor(t / 60)
  const s = t % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function kg(value, digits = 1) {
  if (value === null || value === undefined || value === '') return '—'
  return `${Number(value).toLocaleString(LOCALE, { maximumFractionDigits: digits })} kg`
}

export function number(value) {
  return Number(value || 0).toLocaleString(LOCALE)
}

export function signed(value, unit = '') {
  const n = Number(value || 0)
  const s = n > 0 ? '+' : ''
  return `${s}${n.toLocaleString(LOCALE, { maximumFractionDigits: 1 })}${unit}`
}

export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export const WEEKDAYS_SHORT = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']

export const MEMBER_STATUS = {
  active: { label: 'Al día', tone: 'green' },
  expiring: { label: 'Por vencer', tone: 'amber' },
  expired: { label: 'Vencida', tone: 'red' },
  frozen: { label: 'Congelada', tone: 'blue' },
  none: { label: 'Sin membresía', tone: 'gray' },
}

export const ROLE_LABEL = { owner: 'Dueño', admin: 'Administrador', reception: 'Recepción', trainer: 'Entrenador', member: 'Socio' }

export const PAYMENT_STATUS = {
  paid: { label: 'Pagada', tone: 'green' },
  partial: { label: 'Pago parcial', tone: 'amber' },
  unpaid: { label: 'Pendiente', tone: 'red' },
}

export const LEVELS = { beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' }
export const GOALS = {
  strength: 'Fuerza', hypertrophy: 'Masa muscular', fat_loss: 'Bajar grasa', skills: 'Habilidades',
  endurance: 'Resistencia', general: 'General',
}
export const MUSCLES = {
  chest: 'Pecho', back: 'Espalda', shoulders: 'Hombros', arms: 'Brazos', core: 'Core', legs: 'Piernas',
  glutes: 'Glúteos', full_body: 'Cuerpo completo', cardio: 'Cardio',
}
export const EQUIPMENT = {
  bodyweight: 'Peso corporal', bar: 'Barra', parallettes: 'Paralelas', rings: 'Anillas', dumbbell: 'Mancuernas',
  barbell: 'Barra olímpica', kettlebell: 'Pesa rusa', machine: 'Máquina', band: 'Banda',
}
export const PATTERNS = {
  push: 'Empuje', pull: 'Tracción', squat: 'Sentadilla', hinge: 'Bisagra', lunge: 'Zancada', core: 'Core',
  hold: 'Isométrico', dip: 'Fondos', cardio: 'Cardio', row: 'Remo', bentrow: 'Remo inclinado', curl: 'Curl',
  press: 'Press vertical', hang: 'Colgado', bridge: 'Puente de cadera',
}
export const FEELINGS = { great: 'Excelente', good: 'Bien', ok: 'Normal', tired: 'Cansado', bad: 'Mal' }
export const PAY_METHODS = { cash: 'Efectivo', transfer: 'Transferencia', card: 'Tarjeta', other: 'Otro' }

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  if (!m) return '249 115 22'
  return `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}`
}

export function cx(...classes) {
  return classes.filter(Boolean).join(' ')
}
