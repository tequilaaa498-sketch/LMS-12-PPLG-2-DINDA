import Shell from '@/components/Shell'
import { requireRole } from '@/lib/auth'
import type { ReactNode } from 'react'

export default async function Layout({ children }: { children: ReactNode }) {
  const user = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  return <Shell user={user}>{children}</Shell>
}
