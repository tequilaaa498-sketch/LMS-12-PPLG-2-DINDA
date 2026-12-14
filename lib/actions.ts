'use server'
import { randomUUID } from 'crypto'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import type { Prisma, Role } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { db } from './db'
import { setSession, clearSession, getUser, requireRole, HOME } from './auth'
import type { SessionUser } from './auth'
import { canAccessClass, canManageContent, isRole, usesPrivatePractice } from './permissions'
import { requireHttpUrl } from './urls'
import { parseAssessmentQuestions, parseQuestionOptions } from './assessment'
import { parseSelectedIds } from './school'
import { isLoginCategory, loginIdentityField, normalizeLoginIdentifier, rolesForLoginCategory } from './login-identity'

type LoginState = { error: string } | null
type MasterModel = 'jurusan' | 'tingkat' | 'rombel' | 'mapel'
type DeleteModel = 'kelas' | 'user' | 'materi' | 'asesmen' | 'tugas'

const text = (fd: FormData, key: string): string => {
  const value = fd.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

function id(value: unknown, label: string): number {
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new Error(`${label} tidak valid.`)
  return parsed
}

const formId = (fd: FormData, key: string, label = key): number => id(fd.get(key), label)

function requiredText(fd: FormData, key: string, label: string, max = 180): string {
  const value = text(fd, key)
  if (!value || value.length > max) throw new Error(`${label} wajib diisi (maksimal ${max} karakter).`)
  return value
}

async function savePdf(file: FormDataEntryValue | null): Promise<string | null> {
  if (file === null || (typeof file !== 'string' && file.size === 0)) return null
  if (typeof file === 'string') throw new Error('Lampiran harus berupa file PDF.')
  if (file.size > 10 * 1024 * 1024 || file.type !== 'application/pdf') {
    throw new Error('Lampiran harus berupa PDF dan ukurannya maksimal 10 MB.')
  }
  const contents = Buffer.from(await file.arrayBuffer())
  if (contents.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Isi file bukan dokumen PDF yang valid.')
  }
  const directory = path.resolve(process.cwd(), 'uploads')
  const filename = `${randomUUID()}.pdf`
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, filename), contents, { flag: 'wx' })
  return `/files/${filename}`
}

async function removeUnreferencedUpload(url: string): Promise<void> {
  const filename = typeof url === 'string' ? path.basename(url) : ''
  if (!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.pdf$/i.test(filename)) return
  await unlink(path.join(process.cwd(), 'uploads', filename))
}

async function removeUploadIfUnused(url: string | null): Promise<void> {
  if (!url || !/^\/files\/[\w.-]+\.pdf$/i.test(url)) return
  const [materials, tasks, submissions] = await Promise.all([
    db.materi.count({ where: { url } }),
    db.tugas.count({ where: { lampiran: url } }),
    db.pengumpulan.count({ where: { file: url } }),
  ])
  if (materials + tasks + submissions === 0) await removeUnreferencedUpload(url)
}

async function persistUpload<T>(url: string | null, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (url) await removeUnreferencedUpload(url)
    throw error
  }
}

async function allowedContentTarget(user: SessionUser, kelasId: number, mapelId: number): Promise<{ kelasId: number; mapelId: number }> {
  const kelas = await db.kelas.findUnique({ where: { id: kelasId }, select: { id: true } })
  const mapel = await db.mapel.findUnique({ where: { id: mapelId }, select: { id: true } })
  if (!kelas || !mapel) throw new Error('Kelas atau mapel tidak ditemukan.')
  const assigned = user.role === 'GURU'
    ? Boolean(await db.penugasan.findFirst({ where: { guruId: user.id, kelasId, mapelId }, select: { id: true } }))
    : false
  if (!canAccessClass(user.role, user.kelasId, kelasId, assigned)) {
    throw new Error('Kelas dan mapel tidak termasuk penugasan Guru.')
  }
  return { kelasId, mapelId }
}

async function assertCanManageSavedContent(
  user: SessionUser,
  content: { id: number; kelasId: number; mapelId: number | null; guruId: number },
): Promise<void> {
  const assigned = user.role === 'GURU' && content.mapelId !== null && Boolean(await db.penugasan.findFirst({
    where: { guruId: user.id, kelasId: content.kelasId, mapelId: content.mapelId },
    select: { id: true },
  }))
  if (!canManageContent(user.role, user.id, content.guruId, assigned)) {
    throw new Error('Guru hanya dapat mengelola konten miliknya pada kelas dan mapel yang ditugaskan.')
  }
}

async function contentManager(): Promise<SessionUser> {
  return requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
}

async function adminManager(): Promise<SessionUser> {
  return requireRole('ADMIN', 'SUPER_ADMIN')
}

// ---------- Auth ----------
export async function login(_previousState: LoginState, fd: FormData): Promise<LoginState> {
  const category = text(fd, 'category')
  const identifier = text(fd, 'identifier')
  const rawPassword = fd.get('password')
  const password = typeof rawPassword === 'string' ? rawPassword : ''
  if (!isLoginCategory(category) || !identifier || identifier.length > 254 || !password || password.length > 1024) {
    return { error: 'Peran, identitas, atau password salah.' }
  }
  const identityField = loginIdentityField(category)
  const user = await db.user.findFirst({
    where: {
      role: { in: rolesForLoginCategory(category) },
      [identityField]: normalizeLoginIdentifier(category, identifier),
    },
  })
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return { error: 'Peran, identitas, atau password salah.' }
  }
  await setSession(user)
  redirect(HOME[user.role])
}

export async function logout(): Promise<never> {
  await clearSession()
  redirect('/login')
}

// ---------- School administration ----------
export async function tambahKelas(fd: FormData): Promise<void> {
  await adminManager()
  const rombelId = text(fd, 'rombelId') ? formId(fd, 'rombelId', 'Rombel') : null
  let nama
  let jurusan
  if (rombelId) {
    const rombel = await db.rombel.findUnique({ where: { id: rombelId }, include: { tingkat: { include: { jurusan: true } } } })
    if (!rombel) throw new Error('Rombel tidak ditemukan.')
    nama = `${rombel.tingkat.nama} ${rombel.tingkat.jurusan.nama} ${rombel.nama}`
    jurusan = rombel.tingkat.jurusan.nama
  } else {
    nama = requiredText(fd, 'nama', 'Nama kelas')
    jurusan = requiredText(fd, 'jurusan', 'Jurusan')
  }
  const waliId = text(fd, 'waliId') ? formId(fd, 'waliId', 'Wali kelas') : null
  if (waliId && !(await db.user.findFirst({ where: { id: waliId, role: 'GURU' }, select: { id: true } }))) {
    throw new Error('Wali kelas harus merupakan akun Guru.')
  }
  const data = { nama, jurusan, waliId, deskripsi: text(fd, 'deskripsi') || null }
  if (rombelId) {
    await db.kelas.upsert({ where: { rombelId }, create: { ...data, rombelId }, update: {} })
  } else {
    await db.kelas.create({ data })
  }
  revalidatePath('/admin', 'layout')
}

export async function tambahKelasMassal(fd: FormData): Promise<void> {
  await adminManager()
  const rombelIds = parseSelectedIds(fd.getAll('rombelIds'), 'rombel')
  const rombels = await db.rombel.findMany({
    where: { id: { in: rombelIds } },
    include: { tingkat: { include: { jurusan: true } } },
  })
  if (rombels.length !== rombelIds.length) throw new Error('Sebagian rombel tidak ditemukan; tidak ada kelas yang dibuat.')

  await db.$transaction(rombels.map((rombel) => {
    const nama = `${rombel.tingkat.nama} ${rombel.tingkat.jurusan.nama} ${rombel.nama}`
    return db.kelas.upsert({
      where: { rombelId: rombel.id },
      create: { nama, jurusan: rombel.tingkat.jurusan.nama, rombelId: rombel.id },
      update: {},
    })
  }))
  revalidatePath('/admin', 'layout')
}

export async function tambahUser(role: Role, fd: FormData): Promise<void> {
  const actor = await adminManager()
  if (!isRole(role)) throw new Error('Role akun tidak valid.')
  if ((role === 'ADMIN' || role === 'SUPER_ADMIN') && actor.role !== 'SUPER_ADMIN') {
    throw new Error('Hanya Super Admin yang dapat membuat akun Admin atau Super Admin.')
  }
  const nama = requiredText(fd, 'nama', 'Nama')
  const email = requiredText(fd, 'email', 'Email', 254).toLowerCase()
  const password = text(fd, 'password')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email tidak valid.')
  if (password.length < 12) throw new Error('Password akun baru minimal 12 karakter.')
  const nik = role === 'GURU' ? requiredText(fd, 'nik', 'NIK', 16) : null
  if (nik && !/^\d{16}$/.test(nik)) throw new Error('NIK Guru harus terdiri dari 16 digit.')
  const nis = role === 'SISWA' ? requiredText(fd, 'nis', 'NIS', 64).toUpperCase() : null
  if (nis && /\s/.test(nis)) throw new Error('NIS tidak boleh berisi spasi.')
  const kelasId = role === 'SISWA' ? formId(fd, 'kelasId', 'Kelas') : null
  if (kelasId && !(await db.kelas.findUnique({ where: { id: kelasId }, select: { id: true } }))) {
    throw new Error('Kelas tidak ditemukan.')
  }
  await db.user.create({
    data: {
      nama, email, role,
      nik,
      nis,
      password: await bcrypt.hash(password, 12),
      mapel: role === 'GURU' ? text(fd, 'mapel') || null : null,
      kelasId,
    },
  })
  revalidatePath('/admin', 'layout')
}

export async function tambahMapel(fd: FormData): Promise<void> {
  await adminManager()
  const nama = requiredText(fd, 'nama', 'Nama mapel')
  await db.mapel.upsert({ where: { nama }, create: { nama }, update: {} })
  revalidatePath('/admin/guru')
}

export async function tambahPenugasan(fd: FormData): Promise<void> {
  await adminManager()
  const guruId = formId(fd, 'guruId', 'Guru')
  const kelasId = formId(fd, 'kelasId', 'Kelas')
  const mapelId = formId(fd, 'mapelId', 'Mapel')
  const guru = await db.user.findFirst({ where: { id: guruId, role: 'GURU' }, select: { id: true } })
  const [kelas, mapel] = await Promise.all([
    db.kelas.findUnique({ where: { id: kelasId }, select: { id: true } }),
    db.mapel.findUnique({ where: { id: mapelId }, select: { id: true } }),
  ])
  if (!guru || !kelas || !mapel) throw new Error('Guru, kelas, atau mapel tidak ditemukan.')
  await db.penugasan.upsert({
    where: { guruId_kelasId_mapelId: { guruId, kelasId, mapelId } },
    create: { guruId, kelasId, mapelId },
    update: {},
  })
  revalidatePath('/admin/guru')
}

export async function hapusPenugasan(value: number): Promise<void> {
  await adminManager()
  await db.penugasan.delete({ where: { id: id(value, 'Penugasan') } })
  revalidatePath('/admin/guru')
}

export async function tambahJurusan(fd: FormData): Promise<void> {
  await adminManager()
  const nama = requiredText(fd, 'nama', 'Nama jurusan')
  await db.jurusan.upsert({ where: { nama }, create: { nama }, update: {} })
  revalidatePath('/admin/kelas')
}

export async function tambahTingkat(fd: FormData): Promise<void> {
  await adminManager()
  const nama = requiredText(fd, 'nama', 'Nama tingkat', 40)
  const jurusanId = formId(fd, 'jurusanId', 'Jurusan')
  await db.tingkat.upsert({
    where: { jurusanId_nama: { jurusanId, nama } },
    create: { nama, jurusanId },
    update: {},
  })
  revalidatePath('/admin/kelas')
}

export async function tambahRombel(fd: FormData): Promise<void> {
  await adminManager()
  const nama = requiredText(fd, 'nama', 'Nama rombel', 40)
  const tingkatId = formId(fd, 'tingkatId', 'Tingkat')
  await db.rombel.upsert({
    where: { tingkatId_nama: { tingkatId, nama } },
    create: { nama, tingkatId },
    update: {},
  })
  revalidatePath('/admin/kelas')
}

export async function renameMaster(model: MasterModel, value: number, fd: FormData): Promise<void> {
  await adminManager()
  const masterId = id(value, 'Data master')
  const nama = requiredText(fd, 'nama', 'Nama', 80)
  if (model === 'jurusan') await db.jurusan.update({ where: { id: masterId }, data: { nama } })
  else if (model === 'tingkat') await db.tingkat.update({ where: { id: masterId }, data: { nama } })
  else if (model === 'rombel') await db.rombel.update({ where: { id: masterId }, data: { nama } })
  else await db.mapel.update({ where: { id: masterId }, data: { nama } })
  revalidatePath('/', 'layout')
}

export async function hapusMaster(model: MasterModel, value: number): Promise<void> {
  await adminManager()
  const masterId = id(value, 'Data master')
  let inUse: number
  if (model === 'jurusan') {
    if (!(await db.jurusan.findUnique({ where: { id: masterId }, select: { id: true } }))) throw new Error('Data master tidak ditemukan.')
    inUse = await db.tingkat.count({ where: { jurusanId: masterId } })
    if (!inUse) await db.jurusan.delete({ where: { id: masterId } })
  } else if (model === 'tingkat') {
    if (!(await db.tingkat.findUnique({ where: { id: masterId }, select: { id: true } }))) throw new Error('Data master tidak ditemukan.')
    inUse = await db.rombel.count({ where: { tingkatId: masterId } })
    if (!inUse) await db.tingkat.delete({ where: { id: masterId } })
  } else if (model === 'rombel') {
    if (!(await db.rombel.findUnique({ where: { id: masterId }, select: { id: true } }))) throw new Error('Data master tidak ditemukan.')
    inUse = await db.kelas.count({ where: { rombelId: masterId } })
    if (!inUse) await db.rombel.delete({ where: { id: masterId } })
  } else {
    if (!(await db.mapel.findUnique({ where: { id: masterId }, select: { id: true } }))) throw new Error('Data master tidak ditemukan.')
    const [assignments, materials, assessments, tasks] = await Promise.all([
      db.penugasan.count({ where: { mapelId: masterId } }),
      db.materi.count({ where: { mapelId: masterId } }),
      db.asesmen.count({ where: { mapelId: masterId } }),
      db.tugas.count({ where: { mapelId: masterId } }),
    ])
    inUse = assignments + materials + assessments + tasks
    if (!inUse) await db.mapel.delete({ where: { id: masterId } })
  }
  if (inUse) throw new Error('Data master masih dipakai dan tidak dapat dihapus.')
  revalidatePath('/', 'layout')
}

export async function masukkanSiswa(kelasValue: number, fd: FormData): Promise<void> {
  await adminManager()
  const kelasId = id(kelasValue, 'Kelas')
  const siswaId = formId(fd, 'siswaId', 'Siswa')
  const kelas = await db.kelas.findUnique({ where: { id: kelasId }, select: { id: true } })
  const siswa = await db.user.findFirst({ where: { id: siswaId, role: 'SISWA' }, select: { id: true, kelasId: true } })
  if (!kelas || !siswa) throw new Error('Kelas atau siswa tidak ditemukan.')
  if (siswa.kelasId !== null) throw new Error('Siswa sudah memiliki kelas. Keluarkan dari kelas lama terlebih dahulu.')
  await db.user.update({ where: { id: siswaId }, data: { kelasId } })
  revalidatePath('/admin', 'layout')
}

export async function keluarkanSiswa(value: number): Promise<void> {
  await adminManager()
  const siswaId = id(value, 'Siswa')
  const result = await db.user.updateMany({ where: { id: siswaId, role: 'SISWA' }, data: { kelasId: null } })
  if (!result.count) throw new Error('Siswa tidak ditemukan.')
  revalidatePath('/admin', 'layout')
}

export async function editKelas(value: number, fd: FormData): Promise<void> {
  await adminManager()
  const kelasId = id(value, 'Kelas')
  const rombelId = text(fd, 'rombelId') ? formId(fd, 'rombelId', 'Rombel') : null
  let nama
  let jurusan
  if (rombelId) {
    const rombel = await db.rombel.findUnique({ where: { id: rombelId }, include: { tingkat: { include: { jurusan: true } } } })
    if (!rombel) throw new Error('Rombel tidak ditemukan.')
    nama = `${rombel.tingkat.nama} ${rombel.tingkat.jurusan.nama} ${rombel.nama}`
    jurusan = rombel.tingkat.jurusan.nama
  } else {
    nama = requiredText(fd, 'nama', 'Nama kelas')
    jurusan = requiredText(fd, 'jurusan', 'Jurusan')
  }
  const waliId = text(fd, 'waliId') ? formId(fd, 'waliId', 'Wali kelas') : null
  if (waliId && !(await db.user.findFirst({ where: { id: waliId, role: 'GURU' }, select: { id: true } }))) {
    throw new Error('Wali kelas harus merupakan akun Guru.')
  }
  await db.kelas.update({
    where: { id: kelasId },
    data: { nama, jurusan, rombelId, waliId, deskripsi: text(fd, 'deskripsi') || null },
  })
  revalidatePath('/admin', 'layout')
}

export async function editUser(value: number, fd: FormData): Promise<void> {
  const admin = await adminManager()
  const userId = id(value, 'Akun')
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user || (user.role === 'SUPER_ADMIN' && admin.role !== 'SUPER_ADMIN') || (admin.role === 'ADMIN' && user.role === 'ADMIN')) {
    throw new Error('Akun ini tidak dapat diubah oleh role Anda.')
  }
  const nama = requiredText(fd, 'nama', 'Nama')
  const email = requiredText(fd, 'email', 'Email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email tidak valid.')
  const data: Prisma.UserUncheckedUpdateInput = { nama, email }
  const nik = text(fd, 'nik')
  if (user.role === 'GURU' && !nik) throw new Error('NIK wajib diisi untuk akun Guru.')
  if (nik && !/^\d{16}$/.test(nik)) throw new Error('NIK harus terdiri dari 16 digit.')
  data.nik = nik || null
  const nis = text(fd, 'nis').toUpperCase()
  if (user.role === 'SISWA' && !nis) throw new Error('NIS wajib diisi untuk akun Siswa.')
  if (nis.length > 64 || /\s/.test(nis)) throw new Error('NIS tidak valid.')
  data.nis = nis || null
  if (user.role === 'GURU') data.mapel = text(fd, 'mapel') || null
  if (user.role === 'SISWA') {
    const kelasRaw = text(fd, 'kelasId')
    data.kelasId = kelasRaw ? formId(fd, 'kelasId', 'Kelas') : null
    if (data.kelasId && !(await db.kelas.findUnique({ where: { id: data.kelasId }, select: { id: true } }))) {
      throw new Error('Kelas tidak ditemukan.')
    }
  }
  const password = text(fd, 'password')
  if (password) {
    if (password.length < 12) throw new Error('Password baru minimal 12 karakter.')
    data.password = await bcrypt.hash(password, 12)
  }
  await db.user.update({ where: { id: userId }, data })
  revalidatePath('/admin', 'layout')
  redirect(
    user.role === 'GURU' ? '/admin/guru'
      : user.role === 'SISWA' ? '/admin/kelas'
        : user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' ? '/admin/akun'
          : '/admin/akun/' + user.role.toLowerCase(),
  )
}

// ---------- Content management ----------
export async function ubahRole(value: number, fd: FormData): Promise<void> {
  const actor = await requireRole('SUPER_ADMIN')
  const userId = id(value, 'Akun')
  const roleValue = text(fd, 'role')
  if (!isRole(roleValue)) throw new Error('Role akun tidak valid.')
  const role: Role = roleValue

  await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: userId }, select: { id: true, role: true, nik: true, nis: true } })
    if (!target) throw new Error('Akun tidak ditemukan.')
    if (role === 'GURU' && !target.nik) throw new Error('Isi NIK sebelum mengubah akun menjadi Guru.')
    if (role === 'SISWA' && !target.nis) throw new Error('Isi NIS sebelum mengubah akun menjadi Siswa.')
    if (target.role === 'SUPER_ADMIN' && role !== 'SUPER_ADMIN') {
      const count = await tx.user.count({ where: { role: 'SUPER_ADMIN' } })
      if (count <= 1) throw new Error('Role Super Admin terakhir tidak dapat diturunkan.')
    }
    if (actor.id === userId && role !== 'SUPER_ADMIN' && await tx.user.count({ where: { role: 'SUPER_ADMIN' } }) <= 1) {
      throw new Error('Akun Super Admin terakhir tidak dapat menurunkan rolenya sendiri.')
    }
    if (target.role === 'GURU' && role !== 'GURU') {
      await tx.penugasan.deleteMany({ where: { guruId: userId } })
    }
    await tx.user.update({
      where: { id: userId },
      data: {
        role,
        ...(role !== 'SISWA' ? { kelasId: null } : {}),
        ...(role !== 'GURU' ? { mapel: null } : {}),
      },
    })
  }, { isolationLevel: 'Serializable' })
  revalidatePath('/', 'layout')
}

export async function hapus(model: DeleteModel, value: number): Promise<void> {
  const user = await getUser()
  if (!user) redirect('/login')
  const targetId = id(value, 'Data')
  const modelRoles: Record<DeleteModel, readonly Role[]> = {
    kelas: ['ADMIN', 'SUPER_ADMIN'],
    user: ['ADMIN', 'SUPER_ADMIN'],
    materi: ['GURU', 'ADMIN', 'SUPER_ADMIN'],
    asesmen: ['GURU', 'ADMIN', 'SUPER_ADMIN'],
    tugas: ['GURU', 'ADMIN', 'SUPER_ADMIN'],
  }
  if (!modelRoles[model]?.includes(user.role)) throw new Error('Tidak diizinkan menghapus data ini.')

  if (model === 'user') {
    await db.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: targetId }, select: { role: true } })
      if (!target || (target.role === 'SUPER_ADMIN' && user.role !== 'SUPER_ADMIN') || (user.role === 'ADMIN' && target.role === 'ADMIN')) {
        throw new Error('Akun ini tidak dapat dihapus oleh role Anda.')
      }
      if (target.role === 'SUPER_ADMIN' && await tx.user.count({ where: { role: 'SUPER_ADMIN' } }) <= 1) {
        throw new Error('Super Admin terakhir tidak dapat dihapus.')
      }
      const [attempts, submissions, materials, assessments, tasks] = await Promise.all([
        tx.percobaan.count({ where: { siswaId: targetId } }),
        tx.pengumpulan.count({ where: { siswaId: targetId } }),
        tx.materi.count({ where: { guruId: targetId } }),
        tx.asesmen.count({ where: { guruId: targetId } }),
        tx.tugas.count({ where: { guruId: targetId } }),
      ])
      if (attempts || submissions || materials || assessments || tasks) {
        throw new Error('Akun memiliki riwayat belajar atau konten. Riwayat tidak dihapus bersama akun.')
      }
      await tx.user.delete({ where: { id: targetId } })
    }, { isolationLevel: 'Serializable' })
    revalidatePath('/', 'layout')
    return
  }

  if (model === 'kelas') {
    const counts = await db.kelas.findUnique({
      where: { id: targetId },
      select: { _count: { select: { materi: true, asesmen: true, tugas: true } } },
    })
    if (counts && (counts._count.materi || counts._count.asesmen || counts._count.tugas)) {
      throw new Error('Kelas memiliki riwayat pembelajaran. Arsipkan atau pindahkan data terlebih dahulu.')
    }
    await db.$transaction(async (tx) => {
      await tx.penugasan.deleteMany({ where: { kelasId: targetId } })
      await tx.kelas.delete({ where: { id: targetId } })
    }, { isolationLevel: 'Serializable' })
    revalidatePath('/', 'layout')
    return
  }

  type ManageableContent = { id: number; kelasId: number; mapelId: number | null; guruId: number }
  let row: ManageableContent | null
  let storedUpload: string | null = null
  if (model === 'materi') {
    const material = await db.materi.findUnique({ where: { id: targetId } })
    row = material
    storedUpload = material?.url ?? null
  } else if (model === 'asesmen') {
    row = await db.asesmen.findUnique({ where: { id: targetId } })
  } else {
    const task = await db.tugas.findUnique({ where: { id: targetId } })
    row = task
    storedUpload = task?.lampiran ?? null
  }
  if (!row) throw new Error('Data tidak ditemukan.')
  await assertCanManageSavedContent(user, row)

  if (model === 'asesmen') {
    await db.$transaction(async (tx) => {
      if (await tx.percobaan.count({ where: { asesmenId: targetId } })) {
        throw new Error('Asesmen memiliki riwayat percobaan dan tidak dapat dihapus.')
      }
      await tx.soal.deleteMany({ where: { asesmenId: targetId } })
      await tx.asesmen.delete({ where: { id: targetId } })
    }, { isolationLevel: 'Serializable' })
    revalidatePath('/', 'layout')
    return
  }

  if (model === 'tugas' && await db.pengumpulan.count({ where: { tugasId: targetId } })) {
    throw new Error('Tugas memiliki submission dan tidak dapat dihapus.')
  }
  if (model === 'materi') {
    await db.materi.delete({ where: { id: targetId } })
    await removeUploadIfUnused(storedUpload)
  } else if (model === 'tugas') {
    await db.tugas.delete({ where: { id: targetId } })
    await removeUploadIfUnused(storedUpload)
  }
  revalidatePath('/', 'layout')
}

export async function tambahMateri(fd: FormData): Promise<void> {
  const user = await contentManager()
  const judul = requiredText(fd, 'judul', 'Judul materi')
  const target = await allowedContentTarget(user, formId(fd, 'kelasId', 'Kelas'), formId(fd, 'mapelId', 'Mapel'))
  const tipe = text(fd, 'tipe') === 'LINK' ? 'LINK' : 'PDF'
  const url = tipe === 'PDF' ? await savePdf(fd.get('file')) : requireHttpUrl(text(fd, 'link'))
  if (!url) throw new Error('Pilih file PDF atau tautan materi.')
  await persistUpload(tipe === 'PDF' ? url : null, () =>
    db.materi.create({ data: { judul, tipe, url, ...target, guruId: user.id } }),
  )
  revalidatePath('/guru/materi')
}

export async function editMateri(value: number, fd: FormData): Promise<void> {
  const user = await contentManager()
  const materialId = id(value, 'Materi')
  const material = await db.materi.findUnique({ where: { id: materialId } })
  if (!material) throw new Error('Materi tidak ditemukan.')
  await assertCanManageSavedContent(user, material)

  const judul = requiredText(fd, 'judul', 'Judul materi')
  const typeValue = text(fd, 'tipe')
  if (typeValue !== 'PDF' && typeValue !== 'LINK') throw new Error('Jenis materi tidak valid.')

  const uploadedUrl = typeValue === 'PDF' ? await savePdf(fd.get('file')) : null
  let url: string
  if (typeValue === 'PDF') {
    if (uploadedUrl) url = uploadedUrl
    else if (material.tipe === 'PDF') url = material.url
    else throw new Error('Pilih file PDF untuk mengganti jenis materi.')
  } else {
    const linkValue = text(fd, 'link')
    if (linkValue) url = requireHttpUrl(linkValue)
    else if (material.tipe === 'LINK') url = requireHttpUrl(material.url)
    else throw new Error('Masukkan tautan HTTP(S) untuk mengganti jenis materi.')
  }

  await persistUpload(uploadedUrl, () => db.materi.update({
    where: { id: materialId },
    data: { judul, tipe: typeValue, url },
  }))
  if (material.url !== url) await removeUploadIfUnused(material.url)
  revalidatePath('/guru/materi', 'layout')
  revalidatePath('/siswa/materi', 'page')
}

export async function tambahAsesmen(fd: FormData): Promise<void> {
  const user = await contentManager()
  const judul = requiredText(fd, 'judul', 'Judul asesmen')
  const target = await allowedContentTarget(user, formId(fd, 'kelasId', 'Kelas'), formId(fd, 'mapelId', 'Mapel'))
  const soal = parseAssessmentQuestions(text(fd, 'soal'))
  if (!soal.length) throw new Error('Isi minimal satu soal valid dengan sedikitnya dua opsi dan kunci A, B, atau seterusnya.')
  await db.asesmen.create({
    data: {
      judul,
      tipe: text(fd, 'tipe') === 'UJIAN' ? 'UJIAN' : 'KUIS',
      ...target,
      guruId: user.id,
      soal: { create: soal },
    },
  })
  revalidatePath('/guru/assessmen')
}

export async function editAsesmen(value: number, fd: FormData): Promise<void> {
  const user = await contentManager()
  const asesmenId = id(value, 'Asesmen')
  const assessment = await db.asesmen.findUnique({
    where: { id: asesmenId },
    include: { soal: { orderBy: { id: 'asc' } } },
  })
  if (!assessment) throw new Error('Asesmen tidak ditemukan.')
  await assertCanManageSavedContent(user, assessment)

  const judul = requiredText(fd, 'judul', 'Judul asesmen')
  const tipeValue = text(fd, 'tipe')
  if (tipeValue !== 'KUIS' && tipeValue !== 'UJIAN') throw new Error('Jenis asesmen tidak valid.')
  const soal = parseAssessmentQuestions(text(fd, 'soal'))
  if (!soal.length) throw new Error('Asesmen harus memiliki minimal satu soal valid.')
  const sameQuestions = assessment.soal.length === soal.length && assessment.soal.every((existing, index) => {
    const next = soal[index]
    return existing.teks === next.teks && existing.kunci === next.kunci &&
      JSON.stringify(parseQuestionOptions(existing.opsi)) === JSON.stringify(next.opsi)
  })
  const attempts = await db.percobaan.count({ where: { asesmenId } })
  if (attempts && !sameQuestions) {
    throw new Error('Soal dan kunci tidak dapat diubah setelah ada percobaan; riwayat jawaban harus tetap konsisten.')
  }
  if (attempts && assessment.tipe !== tipeValue) {
    throw new Error('Jenis asesmen tidak dapat diubah setelah ada percobaan.')
  }

  await db.$transaction(async (tx) => {
    await tx.asesmen.update({ where: { id: asesmenId }, data: { judul, tipe: tipeValue } })
    if (!sameQuestions) {
      await tx.soal.deleteMany({ where: { asesmenId } })
      await tx.soal.createMany({
        data: soal.map((question) => ({ asesmenId, ...question })),
      })
    }
  })
  revalidatePath('/guru/assessmen', 'layout')
  revalidatePath('/siswa/assessmen', 'page')
}

export async function tambahTugas(fd: FormData): Promise<void> {
  const user = await contentManager()
  const judul = requiredText(fd, 'judul', 'Judul tugas')
  const target = await allowedContentTarget(user, formId(fd, 'kelasId', 'Kelas'), formId(fd, 'mapelId', 'Mapel'))
  const deadline = new Date(text(fd, 'batas'))
  if (Number.isNaN(deadline.getTime())) throw new Error('Deadline tugas tidak valid.')
  const lampiran = await savePdf(fd.get('lampiran'))
  await persistUpload(lampiran, () =>
    db.tugas.create({
      data: { judul, deskripsi: text(fd, 'deskripsi') || null, lampiran, batas: deadline, ...target, guruId: user.id },
    }),
  )
  revalidatePath('/guru/tugas')
}

export async function editTugas(value: number, fd: FormData): Promise<void> {
  const user = await contentManager()
  const tugasId = id(value, 'Tugas')
  const task = await db.tugas.findUnique({ where: { id: tugasId } })
  if (!task) throw new Error('Tugas tidak ditemukan.')
  await assertCanManageSavedContent(user, task)

  const judul = requiredText(fd, 'judul', 'Judul tugas')
  const deadline = new Date(text(fd, 'batas'))
  if (Number.isNaN(deadline.getTime())) throw new Error('Deadline tugas tidak valid.')
  const uploadedUrl = await savePdf(fd.get('lampiran'))
  await persistUpload(uploadedUrl, () => db.tugas.update({
    where: { id: tugasId },
    data: {
      judul,
      deskripsi: text(fd, 'deskripsi') || null,
      batas: deadline,
      ...(uploadedUrl ? { lampiran: uploadedUrl } : {}),
    },
  }))
  if (uploadedUrl && task.lampiran) await removeUploadIfUnused(task.lampiran)
  revalidatePath('/guru/tugas', 'layout')
  revalidatePath('/siswa/tugas', 'page')
}

export async function nilaiTugas(value: number, fd: FormData): Promise<void> {
  const user = await requireRole('GURU')
  const submissionId = id(value, 'Submission')
  const score = Number(text(fd, 'nilai'))
  if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error('Nilai harus berada di antara 0 dan 100.')
  const submission = await db.pengumpulan.findUnique({
    where: { id: submissionId },
    include: { tugas: true, siswa: { select: { role: true } } },
  })
  if (!submission) throw new Error('Submission tidak ditemukan.')
  if (submission.praktik || submission.siswa.role !== 'SISWA') {
    throw new Error('Percobaan pribadi tidak dapat dinilai sebagai pekerjaan Siswa.')
  }
  if (submission.tugas.guruId !== user.id) {
    throw new Error('Guru hanya dapat menilai tugas yang dikelolanya.')
  }
  await assertCanManageSavedContent(user, submission.tugas)
  await db.pengumpulan.update({ where: { id: submissionId }, data: { nilai: score } })
  revalidatePath('/guru/tugas', 'layout')
}

// ---------- Student work and Super Admin personal attempts ----------
export async function kerjakan(value: number, fd: FormData): Promise<never> {
  const user = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  const asesmenId = id(value, 'Asesmen')
  const assessment = await db.asesmen.findUnique({
    where: { id: asesmenId },
    include: { soal: { orderBy: { id: 'asc' } } },
  })
  if (!assessment || !assessment.soal.length) throw new Error('Asesmen tidak ditemukan atau belum memiliki soal.')
  if (user.role === 'SISWA' && assessment.kelasId !== user.kelasId) {
    throw new Error('Asesmen ini tidak ditujukan untuk kelas Anda.')
  }

  const selectedAnswers: Record<string, number> = {}
  let correct = 0
  for (const question of assessment.soal) {
    const options = parseQuestionOptions(question.opsi)
    const raw = fd.get(`q${question.id}`)
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) continue
    const answer = Number(raw)
    if (answer < 0 || answer >= options.length) continue
    selectedAnswers[String(question.id)] = answer
    if (answer === question.kunci) correct += 1
  }
  const praktik = usesPrivatePractice(user.role)
  await db.percobaan.upsert({
    where: { asesmenId_siswaId_praktik: { asesmenId, siswaId: user.id, praktik } },
    create: {
      asesmenId,
      siswaId: user.id,
      praktik,
      nilai: Math.round((correct / assessment.soal.length) * 1000) / 10,
      jawaban: selectedAnswers,
    },
    update: {},
  })
  revalidatePath('/siswa/assessmen')
  redirect(`/siswa/assessmen/${asesmenId}`)
}

export async function kumpulTugas(value: number, fd: FormData): Promise<void> {
  const user = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  const tugasId = id(value, 'Tugas')
  const task = await db.tugas.findUnique({ where: { id: tugasId } })
  if (!task) throw new Error('Tugas tidak ditemukan.')
  if (user.role === 'SISWA' && task.kelasId !== user.kelasId) {
    throw new Error('Tugas ini tidak ditujukan untuk kelas Anda.')
  }
  if (new Date() > task.batas) throw new Error('Deadline tugas sudah lewat.')
  const file = await savePdf(fd.get('file'))
  const linkValue = text(fd, 'link')
  const link = linkValue ? requireHttpUrl(linkValue) : null
  if (!file && !link) throw new Error('Lampirkan PDF atau tautan tugas.')
  const praktik = usesPrivatePractice(user.role)
  await persistUpload(file, () => db.pengumpulan.upsert({
    where: { tugasId_siswaId_praktik: { tugasId, siswaId: user.id, praktik } },
    update: { file, link, waktu: new Date() },
    create: { tugasId, siswaId: user.id, praktik, file, link },
  }))
  revalidatePath('/siswa/tugas')
}
