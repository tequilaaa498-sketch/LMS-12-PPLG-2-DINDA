import { PrismaClient, type Prisma, type Role } from '@prisma/client'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import path from 'node:path'
import { configureDatabaseUrl } from '../lib/database-url'

dotenv.config({ path: path.resolve(process.cwd(), '.env') })
configureDatabaseUrl()

if (process.env.NODE_ENV === 'production') {
  throw new Error('Sample data is disabled in production.')
}
function getSeedPassword(): string {
  const password = process.env.SEED_PASSWORD
  if (!password || password.length < 12) {
    throw new Error('Set SEED_PASSWORD to a password of at least 12 characters before seeding.')
  }
  return password
}
const plainPassword = getSeedPassword()

const db = new PrismaClient()
type SeedExtras = Pick<Prisma.UserUncheckedCreateInput, 'mapel' | 'kelasId'>

async function main(): Promise<void> {
  const password = await bcrypt.hash(plainPassword, 12)
  const mk = (nama: string, email: string, role: Role, extra: SeedExtras = {}) =>
    db.user.upsert({ where: { email }, update: {}, create: { nama, email, password, role, ...extra } })

  await mk('Admin Sekolah', 'admin@sekolah.sch.id', 'ADMIN')
  await mk('Kepala Sekolah', 'kepsek@sekolah.sch.id', 'KEPSEK')
  await mk('Tim Kurikulum', 'kurikulum@sekolah.sch.id', 'KURIKULUM')
  const sari = await mk('Ibu Sari', 'sari@sekolah.sch.id', 'GURU', { mapel: 'Matematika' })
  await mk('Pak Rudi', 'rudi@sekolah.sch.id', 'GURU', { mapel: 'Bahasa Indonesia' })

  const kelas = await db.kelas.upsert({
    where: { nama: 'X PPLG 1' }, update: {},
    create: { nama: 'X PPLG 1', jurusan: 'PPLG', waliId: sari.id },
  })
  const mapel = await db.mapel.upsert({
    where: { nama: 'Matematika' }, update: {}, create: { nama: 'Matematika' },
  })
  await db.penugasan.upsert({
    where: { guruId_kelasId_mapelId: { guruId: sari.id, kelasId: kelas.id, mapelId: mapel.id } },
    update: {},
    create: { guruId: sari.id, kelasId: kelas.id, mapelId: mapel.id },
  })
  await mk('Ahmad Fauzi', 'ahmad@sekolah.sch.id', 'SISWA', { kelasId: kelas.id })
  await mk('Nadya Putri', 'nadya@sekolah.sch.id', 'SISWA', { kelasId: kelas.id })
  console.log('Seed selesai. Semua akun contoh menggunakan SEED_PASSWORD.')
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Unexpected seed error.')
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
