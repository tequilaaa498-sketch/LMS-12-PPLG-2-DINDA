type DatabaseEnvironment = Partial<Record<'DATABASE_URL' | 'DB_HOST' | 'DB_PORT' | 'DB_USER' | 'DB_PASSWORD' | 'DB_NAME', string>>

export function createDatabaseUrl(environment: DatabaseEnvironment): string {
  const { DATABASE_URL, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = environment
  let connectionString = DATABASE_URL
  if (!connectionString) {
    if (!DB_HOST || !DB_PORT || !DB_USER || !DB_NAME) {
      throw new Error('Set DATABASE_URL or DB_HOST, DB_PORT, DB_USER, and DB_NAME.')
    }

    const credentials = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD ?? '')}`
    connectionString = `mysql://${credentials}@${DB_HOST}:${DB_PORT}/${encodeURIComponent(DB_NAME)}`
  }

  const url = new URL(connectionString)
  if (url.hostname.toLowerCase().endsWith('.tidbcloud.com')) {
    url.searchParams.set('sslaccept', 'strict')
  }
  return url.toString()
}

export function configureDatabaseUrl(): string {
  process.env.DATABASE_URL = createDatabaseUrl({
    DATABASE_URL: process.env.DATABASE_URL,
    DB_HOST: process.env.DB_HOST,
    DB_PORT: process.env.DB_PORT,
    DB_USER: process.env.DB_USER,
    DB_PASSWORD: process.env.DB_PASSWORD,
    DB_NAME: process.env.DB_NAME,
  })
  return process.env.DATABASE_URL
}
