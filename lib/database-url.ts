export function configureDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL

  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env
  if (!DB_HOST || !DB_PORT || !DB_USER || !DB_NAME) {
    throw new Error('Set DATABASE_URL or DB_HOST, DB_PORT, DB_USER, and DB_NAME.')
  }

  const credentials = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD ?? '')}`
  process.env.DATABASE_URL = `mysql://${credentials}@${DB_HOST}:${DB_PORT}/${encodeURIComponent(DB_NAME)}`
  return process.env.DATABASE_URL
}
