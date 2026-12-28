import {
  Activity, Cake, CalendarCheck, Crown, DoorOpen, Dumbbell, Flame, Footprints, House, Lock, Medal, PartyPopper, Repeat, Sunrise, Trophy, Users, Zap,
} from 'lucide-react'
import { cx } from '../lib/format'

export const ACHIEVEMENT_ICONS = {
  footprints: Footprints, 'door-open': DoorOpen, house: House, crown: Crown, dumbbell: Dumbbell, activity: Activity, flame: Flame, zap: Zap,
  'calendar-check': CalendarCheck, trophy: Trophy, repeat: Repeat, medal: Medal, users: Users, 'party-popper': PartyPopper, sunrise: Sunrise, cake: Cake,
}
export const TIER = {
  bronze: { ring: 'from-[#E8A86A] via-[#A8642E] to-[#6B3A17]', text: 'text-[#E8A86A]', glow: 'shadow-[0_0_28px_-6px_#E8A86A]' },
  silver: { ring: 'from-[#F1F4F8] via-[#A9B3C1] to-[#5D6778]', text: 'text-[#D5DCE6]', glow: 'shadow-[0_0_28px_-6px_#C9D1DC]' },
  gold: { ring: 'from-[#FFE48A] via-[#E2A925] to-[#8A5A07]', text: 'text-[#F5C84C]', glow: 'shadow-[0_0_32px_-6px_#F5C84C]' },
}

/** Medalla de un logro: con el color de su nivel si está desbloqueada, apagada con candado si no. */
export function Medallion({ icon, tier = 'bronze', unlocked, size = 64 }) {
  const Icon = ACHIEVEMENT_ICONS[icon] || Medal
  const t = TIER[tier]
  return (
    <div className={cx('relative shrink-0 rounded-full p-[3px]', unlocked ? `bg-gradient-to-br ${t.ring} ${t.glow}` : 'bg-white/[0.06]')} style={{ width: size, height: size }}>
      <div className={cx('grid h-full w-full place-items-center rounded-full', unlocked ? 'bg-ink-900' : 'bg-ink-900/80')}>
        <Icon className={cx(unlocked ? t.text : 'text-ink-600')} style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={2} />
      </div>
      {!unlocked && <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-ink-800 ring-2 ring-ink-900"><Lock className="h-2.5 w-2.5 text-ink-500" /></span>}
    </div>
  )
}
