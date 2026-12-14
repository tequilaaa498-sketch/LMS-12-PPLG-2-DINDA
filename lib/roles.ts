import type { Role } from '@prisma/client'

export const HOME: Record<Role, string> = {
  SUPER_ADMIN: '/admin',
  ADMIN: '/admin',
  GURU: '/guru',
  SISWA: '/siswa',
  KEPSEK: '/pimpinan',
  KURIKULUM: '/pimpinan',
}
