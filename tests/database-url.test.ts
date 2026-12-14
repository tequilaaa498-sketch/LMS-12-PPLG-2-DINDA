import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDatabaseUrl } from '../lib/database-url'

test('TiDB Cloud URLs require strict TLS for Prisma', () => {
  const url = createDatabaseUrl({
    DB_HOST: 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',
    DB_PORT: '4000',
    DB_USER: 'cluster.user',
    DB_PASSWORD: 'not-printed',
    DB_NAME: 'Coquette',
  })
  const parsed = new URL(url)
  assert.equal(parsed.searchParams.get('sslaccept'), 'strict')
  assert.equal(parsed.hostname, 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com')
})

test('TiDB TLS verification stays strict and local MySQL stays unchanged', () => {
  const tidb = createDatabaseUrl({
    DATABASE_URL: 'mysql://user:pass@gateway01.prod.aws.tidbcloud.com:4000/Coquette?sslaccept=accept_invalid_certs',
  })
  assert.equal(new URL(tidb).searchParams.get('sslaccept'), 'strict')

  const local = createDatabaseUrl({
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_USER: 'root',
    DB_PASSWORD: '',
    DB_NAME: 'Coquette',
  })
  assert.equal(new URL(local).searchParams.has('sslaccept'), false)
})
