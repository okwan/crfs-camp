import type { Access, FieldAccess } from 'payload'

export type Role = 'organizer' | 'leader' | 'parent'

type WithRole = { role?: Role | null } | null | undefined

export const hasRole = (user: unknown, ...roles: Role[]): boolean =>
  Boolean(user && roles.includes((user as WithRole)?.role as Role))

export const isOrganizer: Access = ({ req: { user } }) => hasRole(user, 'organizer')

export const isStaff: Access = ({ req: { user } }) => hasRole(user, 'organizer', 'leader')

export const isOrganizerField: FieldAccess = ({ req: { user } }) => hasRole(user, 'organizer')

export const anyone: Access = () => true
