import path from 'node:path'
import readline from 'node:readline'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import dotenv from 'dotenv'
import { configureDatabaseUrl } from '../lib/database-url'

dotenv.config({ path: path.resolve(process.cwd(), '.env') })
configureDatabaseUrl()

const db = new PrismaClient()

function ask(prompt: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => rl.question(prompt, (answer) => {
    rl.close()
    resolve(answer.trim())
  }))
}

function askSecret(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run this command from an interactive terminal so the password is not exposed.')
  }
  process.stdout.write(prompt)
  process.stdin.setRawMode(true)
  process.stdin.resume()
  process.stdin.setEncoding('utf8')
  let value = ''
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      process.stdin.removeListener('data', onData)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
    }
    const onData = (chunk: string | Buffer) => {
      for (const character of chunk.toString()) {
        if (character === '\u0003') {
          cleanup()
          reject(new Error('Cancelled.'))
          return
        }
        if (character === '\r' || character === '\n') {
          cleanup()
          resolve(value)
          return
        }
        if (character === '\u0008' || character === '\u007f') {
          value = value.slice(0, -1)
        } else if (character >= ' ') {
          value += character
        }
      }
    }
    process.stdin.on('data', onData)
  })
}

async function main(): Promise<void> {
  if (await db.user.count({ where: { role: 'SUPER_ADMIN' } })) {
    throw new Error('A Super Admin already exists; bootstrap is only for the first account.')
  }

  const nama = await ask('Nama Super Admin: ')
  const email = (await ask('Username Super Admin (email): ')).toLowerCase()
  if (!nama || nama.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Nama atau email tidak valid.')
  }
  if (await db.user.findUnique({ where: { email } })) {
    throw new Error('Email sudah terdaftar. Bootstrap tidak akan mengubah role akun yang ada.')
  }
  if ((await ask(`Buat akun Super Admin baru untuk ${email}? Ketik YA untuk melanjutkan: `)) !== 'YA') {
    throw new Error('Cancelled.')
  }

  const password = await askSecret('Password baru (minimal 12 karakter): ')
  if (password.length < 12) throw new Error('Password minimal 12 karakter.')
  const confirmation = await askSecret('Ulangi password: ')
  if (password !== confirmation) throw new Error('Password tidak cocok.')

  await db.user.create({
    data: { nama, email, password: await bcrypt.hash(password, 12), role: 'SUPER_ADMIN' },
  })
  process.stdout.write('Akun Super Admin berhasil dibuat.\n')
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'Unexpected bootstrap error.'}\n`)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
