import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Prisma, Role, User } from '@prisma/client'
import { db } from './db'
import { isRole } from './permissions'
import { HOME } from './roles'
export { HOME } from './roles'

export type SessionUser = Prisma.UserGetPayload<{ include: { kelas: true } }>

const key = () => {
  const secret = process.env.AUTH_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('AUTH_SECRET must contain at least 32 bytes.')
  }
  return new TextEncoder().encode(secret)
}

export async function setSession(user: Pick<User, 'id' | 'role'>): Promise<void> {
  const token = await new SignJWT({ role: user.role })
    .setSubject(String(user.id))
    .setIssuer('lms-sekolah')
    .setAudience('lms-sekolah-users')
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(key())
  ;(await cookies()).set('sesi', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  })
}
export async function clearSession(): Promise<void> { (await cookies()).delete('sesi') }

export async function getUser(): Promise<SessionUser | null> {
  const t = (await cookies()).get('sesi')?.value
  if (!t) return null
  let payload
  try {
    ;({ payload } = await jwtVerify(t, key(), {
      algorithms: ['HS256'],
      issuer: 'lms-sekolah',
      audience: 'lms-sekolah-users',
    }))
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('AUTH_SECRET')) throw error
    return null
  }
  const id = Number(payload.sub)
  if (!Number.isSafeInteger(id) || id < 1 || !isRole(payload.role)) return null
  const user = await db.user.findUnique({ where: { id }, include: { kelas: true } })
  return user?.role === payload.role ? user : null
}
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const u = await getUser()
  if (!u) redirect('/login')
  if (!roles.includes(u.role)) redirect(HOME[u.role])
  return u
}
