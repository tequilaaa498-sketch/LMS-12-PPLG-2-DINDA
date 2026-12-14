import type { Role } from '@prisma/client'

export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'GURU', 'SISWA', 'KEPSEK', 'KURIKULUM'] as const satisfies readonly Role[]

const AREA_ACCESS: Readonly<Record<string, readonly Role[]>> = {
  admin: ['ADMIN', 'SUPER_ADMIN'],
  guru: ['GURU', 'ADMIN', 'SUPER_ADMIN'],
  siswa: ['SISWA', 'ADMIN', 'SUPER_ADMIN'],
  pimpinan: ['KEPSEK', 'KURIKULUM'],
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}

export function usesPrivatePractice(role: Role): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN'
}

export function canAccessArea(role: Role, pathname: string): boolean {
  const area = pathname.split('/').filter(Boolean)[0]
  return Boolean(AREA_ACCESS[area]?.includes(role))
}

export function canManageContent(role: Role, userId: number, ownerId: number, isAssigned: boolean): boolean {
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return true
  return role === 'GURU' && userId === ownerId && isAssigned
}

export function canAccessClass(role: Role, userClassId: number | null, classId: number, isAssigned: boolean): boolean {
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') return true
  if (role === 'SISWA') return userClassId === classId
  return role === 'GURU' && isAssigned
}
