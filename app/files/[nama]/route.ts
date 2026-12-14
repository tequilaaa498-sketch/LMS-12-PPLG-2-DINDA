import { readFile } from 'fs/promises'
import path from 'path'
import { db } from '@/lib/db'
import { getUser } from '@/lib/auth'
import { canAccessClass, canManageContent } from '@/lib/permissions'

type FileRouteContext = { params: Promise<{ nama: string }> }

export async function GET(_request: Request, { params }: FileRouteContext): Promise<Response> {
  const user = await getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const { nama } = await params
  const filename = path.basename(nama)
  if (filename !== nama || !/^[\w.-]+\.pdf$/i.test(filename)) return new Response('Tidak ditemukan', { status: 404 })
  const url = `/files/${filename}`
  const [material, submission] = await Promise.all([
    db.materi.findFirst({ where: { url }, select: { kelasId: true, mapelId: true, guruId: true } }),
    db.pengumpulan.findFirst({
      where: { file: url },
      select: { siswaId: true, tugas: { select: { kelasId: true, mapelId: true, guruId: true } } },
    }),
  ])
  if (!material && !submission) return new Response('Tidak ditemukan', { status: 404 })

  const isPrivileged = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'
  let allowed = isPrivileged
  if (material) {
    if (user.role === 'SISWA') allowed ||= canAccessClass(user.role, user.kelasId, material.kelasId, false)
    if (user.role === 'GURU') {
      const assigned = material.mapelId !== null && Boolean(await db.penugasan.findFirst({
        where: { guruId: user.id, kelasId: material.kelasId, mapelId: material.mapelId },
        select: { id: true },
      }))
      allowed ||= canManageContent(user.role, user.id, material.guruId, assigned)
    }
  }
  if (submission) {
    if (user.role === 'SISWA') allowed ||= submission.siswaId === user.id
    if (user.role === 'GURU') {
      const assigned = submission.tugas.mapelId !== null && Boolean(await db.penugasan.findFirst({
        where: { guruId: user.id, kelasId: submission.tugas.kelasId, mapelId: submission.tugas.mapelId },
        select: { id: true },
      }))
      allowed ||= canManageContent(user.role, user.id, submission.tugas.guruId, assigned)
    }
  }
  if (!allowed) return new Response('Forbidden', { status: 403 })

  try {
    const file = await readFile(path.join(process.cwd(), 'uploads', filename))
    return new Response(file, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return new Response('Tidak ditemukan', { status: 404 })
    }
    throw error
  }
}
