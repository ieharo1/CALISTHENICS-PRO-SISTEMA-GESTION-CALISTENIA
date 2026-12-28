import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const STAFF_ROLES = ['owner', 'admin', 'trainer']
export const MANAGER_ROLES = ['owner', 'admin']

export const useSession = create(
  persist(
    (set, get) => ({
      user: null,
      memberships: [],
      access: null,
      refresh: null,
      activeGymId: null,

      setSession: ({ user, memberships, tokens }) => {
        const current = get().activeGymId
        const keep = memberships.find((m) => m.gym.id === current)
        set({
          user,
          memberships,
          access: tokens?.access ?? get().access,
          refresh: tokens?.refresh ?? get().refresh,
          activeGymId: keep ? current : memberships[0]?.gym.id ?? null,
        })
      },
      setTokens: (access, refresh) => set({ access, refresh: refresh ?? get().refresh }),
      setUser: (user) => set({ user }),
      setMemberships: (memberships) => set({ memberships }),
      switchGym: (gymId) => set({ activeGymId: gymId }),
      logout: () => set({ user: null, memberships: [], access: null, refresh: null, activeGymId: null }),
    }),
    { name: 'calipro-session' },
  ),
)

export function useMembership() {
  const memberships = useSession((s) => s.memberships)
  const activeGymId = useSession((s) => s.activeGymId)
  return memberships.find((m) => m.gym.id === activeGymId) || memberships[0] || null
}

export function useRole() {
  const m = useMembership()
  const role = m?.role || null
  return {
    role,
    isStaff: STAFF_ROLES.includes(role),
    isManager: MANAGER_ROLES.includes(role),
    isOwner: role === 'owner',
    isMember: role === 'member',
  }
}

export function homePathFor(role) {
  return STAFF_ROLES.includes(role) ? '/panel' : '/inicio'
}
