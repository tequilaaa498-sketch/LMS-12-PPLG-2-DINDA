import type { Role } from '@prisma/client'

export type LoginCategory = 'ADMIN' | 'GURU' | 'SISWA'
export type LoginIdentityField = 'email' | 'nik' | 'nis'

const adminRoles: readonly Role[] = ['ADMIN', 'SUPER_ADMIN', 'KEPSEK', 'KURIKULUM']

export function isLoginCategory(value: string): value is LoginCategory {
  return value === 'ADMIN' || value === 'GURU' || value === 'SISWA'
}

export function rolesForLoginCategory(category: LoginCategory): Role[] {
  return category === 'ADMIN' ? [...adminRoles] : [category]
}

export function loginIdentityField(category: LoginCategory): LoginIdentityField {
  if (category === 'GURU') return 'nik'
  if (category === 'SISWA') return 'nis'
  return 'email'
}

export function normalizeLoginIdentifier(category: LoginCategory, identifier: string): string {
  const trimmed = identifier.trim()
  return category === 'SISWA' ? trimmed.toUpperCase() : trimmed.toLowerCase()
}
