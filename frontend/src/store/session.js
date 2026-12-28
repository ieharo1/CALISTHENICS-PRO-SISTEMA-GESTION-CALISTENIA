import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const STAFF_ROLES = ['owner', 'admin', 'reception', 'trainer']
export const MANAGER_ROLES = ['owner', 'admin']

export const useSession = create(
  persist(
    (set, get) => ({
      user: null,
      memberships: [],
      access: null,
      refresh: null,
      activeGymId: null,
      activeBranchId: null,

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
      switchGym: (gymId) => set({ activeGymId: gymId, activeBranchId: null }),
      switchBranch: (branchId) => set({ activeBranchId: branchId }),
      logout: () => set({ user: null, memberships: [], access: null, refresh: null, activeGymId: null, activeBranchId: null }),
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

/** Permisos del rol en el gimnasio activo: ``can('members.edit')``. */
export function useCan() {
  const m = useMembership()
  const perms = m?.permissions
  return (key) => (perms ? perms.includes(key) : ['owner', 'admin'].includes(m?.role))
}

/** Sede elegida (para el equipo). ``null`` significa todas las sedes que puede ver. */
export function useBranch() {
  const m = useMembership()
  const activeBranchId = useSession((s) => s.activeBranchId)
  const branches = m?.branches || []
  const branch = branches.find((b) => b.id === activeBranchId) || null
  return { branch, branches, multi: branches.length > 1 }
}

export function homePathFor(role) {
  if (role === 'reception') return '/recepcion'
  return STAFF_ROLES.includes(role) ? '/panel' : '/inicio'
}
