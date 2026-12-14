import path from 'node:path'
import dotenv from 'dotenv'
import { PrismaClient, Prisma } from '@prisma/client'
import { createDatabaseUrl } from '../lib/database-url'

dotenv.config({ path: path.resolve(process.cwd(), '.env') })

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env
if (!DB_HOST?.toLowerCase().endsWith('.tidbcloud.com')) {
  throw new Error('Database creation is restricted to a TiDB Cloud DB_HOST.')
}
if (!DB_PORT || !DB_USER || !DB_NAME || !/^[A-Za-z0-9_]{1,64}$/.test(DB_NAME)) {
  throw new Error('Set valid DB_PORT, DB_USER, and DB_NAME values.')
}

const adminUrl = createDatabaseUrl({
  DB_HOST,
  DB_PORT,
  DB_USER,
  DB_PASSWORD,
  DB_NAME: 'test',
})
const db = new PrismaClient({ datasources: { db: { url: adminUrl } } })

async function main(): Promise<void> {
  const found = await db.$queryRaw<Array<{ schema_name: string }>>(
    Prisma.sql`SELECT SCHEMA_NAME AS schema_name FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ${DB_NAME}`,
  )
  if (found.length) {
    process.stdout.write('Database sudah ada; tidak ada perubahan.\n')
    return
  }

  await db.$executeRawUnsafe(`CREATE DATABASE \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  const verified = await db.$queryRaw<Array<{ schema_name: string }>>(
    Prisma.sql`SELECT SCHEMA_NAME AS schema_name FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ${DB_NAME}`,
  )
  if (!verified.length) throw new Error('Database creation could not be verified.')
  process.stdout.write('Database berhasil dibuat. Belum ada tabel atau data yang diubah.\n')
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'Unexpected database creation error.'}\n`)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
