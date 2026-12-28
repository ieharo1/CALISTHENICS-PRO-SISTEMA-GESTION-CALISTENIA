import { beforeEach, describe, expect, it } from 'vitest'
import { homePathFor, useSession } from '../store/session'

const gym = (id, role) => ({ id, role, code: '1001', gym: { id, name: `Gym ${id}`, brand_color: '#F97316', currency: 'USD' } })

describe('sesión', () => {
  beforeEach(() => useSession.getState().logout())

  it('elige el primer gimnasio al entrar', () => {
    useSession.getState().setSession({ user: { id: 1 }, memberships: [gym(7, 'owner'), gym(9, 'member')], tokens: { access: 'a', refresh: 'r' } })
    expect(useSession.getState().activeGymId).toBe(7)
  })

  it('mantiene el gimnasio elegido si sigue disponible', () => {
    const s = useSession.getState()
    s.setSession({ user: { id: 1 }, memberships: [gym(7, 'owner'), gym(9, 'member')], tokens: { access: 'a' } })
    s.switchGym(9)
    s.setSession({ user: { id: 1 }, memberships: [gym(7, 'owner'), gym(9, 'member')] })
    expect(useSession.getState().activeGymId).toBe(9)
    expect(useSession.getState().access).toBe('a')
  })

  it('manda al equipo al panel y al socio al inicio', () => {
    expect(homePathFor('trainer')).toBe('/panel')
    expect(homePathFor('member')).toBe('/inicio')
  })
})
