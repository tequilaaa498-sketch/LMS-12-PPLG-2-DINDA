import path from 'node:path'
import { spawnSync } from 'node:child_process'
import dotenv from 'dotenv'
import { configureDatabaseUrl } from '../lib/database-url'

dotenv.config({ path: path.resolve(process.cwd(), '.env') })
configureDatabaseUrl()

const args = process.argv.slice(2)
if (!args.length) throw new Error('Provide a Prisma command.')

const prisma = path.resolve(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js')
const result = spawnSync(process.execPath, [prisma, ...args], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
