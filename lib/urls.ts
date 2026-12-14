export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null
  let url
  try { url = new URL(value) } catch { return null }
  if (!['http:', 'https:'].includes(url.protocol)) return null
  return url.toString()
}

export function safeMaterialUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (/^\/files\/[\w.-]+\.pdf$/i.test(value)) return value
  return safeHttpUrl(value)
}

export function requireHttpUrl(value: string): string {
  const url = safeHttpUrl(value)
  if (!url) throw new Error('Tautan hanya boleh berupa URL HTTP atau HTTPS yang valid.')
  return url
}
