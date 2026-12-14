import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import bcrypt from 'bcryptjs'
import { PrismaClient, type Role } from '@prisma/client'
import dotenv from 'dotenv'
import { configureDatabaseUrl } from '../lib/database-url'

const envPath = path.resolve(process.cwd(), '.env')
dotenv.config({ path: envPath })
configureDatabaseUrl()

const db = new PrismaClient()

const accountDefinitions: Array<{ role: Role; nama: string; email: string }> = [
  { role: 'SUPER_ADMIN', nama: 'Super Admin', email: 'superadmin@coquette.test' },
  { role: 'ADMIN', nama: 'Admin Sekolah', email: 'admin@coquette.test' },
  { role: 'KEPSEK', nama: 'Kepala Sekolah', email: 'kepsek@coquette.test' },
  { role: 'KURIKULUM', nama: 'Kurikulum', email: 'kurikulum@coquette.test' },
]

async function ensureAuthSecret(): Promise<{ generated: boolean; persisted: boolean }> {
  let envContents = ''
  try {
    envContents = await readFile(envPath, 'utf8')
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error
  }

  const fileSecret = dotenv.parse(envContents).AUTH_SECRET?.trim() || null
  const runtimeSecret = process.env.AUTH_SECRET?.trim() || null
  if (fileSecret && runtimeSecret && fileSecret !== runtimeSecret) {
    throw new Error('AUTH_SECRET pada environment berbeda dari .env. Samakan nilainya sebelum bootstrap.')
  }

  const existingSecret = runtimeSecret || fileSecret
  if (existingSecret && Buffer.byteLength(existingSecret, 'utf8') < 32) {
    throw new Error('AUTH_SECRET harus memiliki panjang minimal 32 byte.')
  }

  const generated = !existingSecret
  const secret = existingSecret || randomBytes(32).toString('base64url')
  const persisted = generated || !fileSecret
  if (persisted) {
    const lines = envContents ? envContents.split(/\r?\n/) : []
    const secretLine = lines.findIndex((line) => /^\s*(?:export\s+)?AUTH_SECRET\s*=/.test(line))
    if (secretLine >= 0) lines[secretLine] = `AUTH_SECRET=${secret}`
    else lines.push(`AUTH_SECRET=${secret}`)
    const newline = envContents.includes('\r\n') ? '\r\n' : '\n'
    const updated = `${lines.join(newline).replace(/[\r\n]+$/, '')}${newline}`
    await writeFile(envPath, updated, 'utf8')
  }

  process.env.AUTH_SECRET = secret
  return { generated, persisted }
}

async function main(): Promise<void> {
  const existing = await db.user.findMany({
    where: {
      OR: [
        { role: { in: accountDefinitions.map(({ role }) => role) } },
        { email: { in: accountDefinitions.map(({ email }) => email) } },
      ],
    },
    select: { role: true, email: true },
  })
  if (existing.length) {
    throw new Error('Bootstrap dibatalkan: sudah ada akun pengelola atau username bootstrap terpakai. Tidak ada akun yang diubah.')
  }

  const authSecret = await ensureAuthSecret()
  const credentials = await Promise.all(accountDefinitions.map(async (account) => {
    const password = randomBytes(32).toString('base64url')
    return {
      ...account,
      password,
      passwordHash: await bcrypt.hash(password, 12),
    }
  }))

  await db.$transaction(credentials.map(({ passwordHash, ...account }) => db.user.create({
    data: { ...account, password: passwordHash },
  })))

  if (authSecret.persisted) {
    process.stdout.write(`AUTH_SECRET ${authSecret.generated ? 'dibuat' : 'disimpan'} ke .env; restart server dev sebelum login.\n`)
  }
  process.stdout.write('\nAkun awal berhasil dibuat. Simpan password berikut sekarang; password hanya ditampilkan sekali.\n')
  process.stdout.write('Role\tUsername\tPassword\n')
  for (const { role, email, password } of credentials) {
    process.stdout.write(`${role}\t${email}\t${password}\n`)
  }
  process.stdout.write('\nJangan bagikan kredensial ini. Jika hilang, reset password; command ini tidak dapat menampilkannya kembali.\n')
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'Unexpected bootstrap error.'}\n`)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
