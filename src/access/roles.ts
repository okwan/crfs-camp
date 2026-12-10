import type { Access, FieldAccess, Where } from 'payload'

export type Role = 'organizer' | 'leader' | 'parent'

type WithRole = { id?: number | string; role?: Role | null } | null | undefined

export const hasRole = (user: unknown, ...roles: Role[]): boolean =>
  Boolean(user && roles.includes((user as WithRole)?.role as Role))

export const isOrganizer: Access = ({ req: { user } }) => hasRole(user, 'organizer')

export const isStaff: Access = ({ req: { user } }) => hasRole(user, 'organizer', 'leader')

export const isOrganizerField: FieldAccess = ({ req: { user } }) => hasRole(user, 'organizer')

export const anyone: Access = () => true

/** Organizers see everything; leaders see records for camps they lead; parents see their own. */
export const organizerLeaderOrGuardian =
  (leaderWhere: (userId: number | string) => Where): Access =>
  ({ req: { user } }) => {
    if (!user) return false
    if (hasRole(user, 'organizer')) return true
    const own: Where = { guardian: { equals: user.id } }
    if (hasRole(user, 'leader')) return { or: [leaderWhere(user.id), own] } as Where
    return own
  }
