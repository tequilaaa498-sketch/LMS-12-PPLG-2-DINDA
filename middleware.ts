import { NextResponse, type NextRequest } from 'next/server'
import { jwtVerify } from 'jose'
import { canAccessArea, isRole } from './lib/permissions'
import { HOME } from './lib/roles'

export async function middleware(req: NextRequest) {
  const secret = process.env.AUTH_SECRET
  if (!secret || new TextEncoder().encode(secret).length < 32) {
    return NextResponse.json({ error: 'Server authentication is not configured.' }, { status: 503 })
  }
  let role
  try {
    const token = req.cookies.get('sesi')?.value
    if (!token) return NextResponse.redirect(new URL('/login', req.url))
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ['HS256'],
      issuer: 'lms-sekolah',
      audience: 'lms-sekolah-users',
    })
    if (!isRole(payload.role)) throw new Error('Invalid session role.')
    role = payload.role
  } catch {
    return NextResponse.redirect(new URL('/login', req.url))
  }
  if (!canAccessArea(role, req.nextUrl.pathname)) {
    return NextResponse.redirect(new URL(HOME[role], req.url))
  }
  return NextResponse.next()
}
export const config = { matcher: ['/admin/:path*', '/guru/:path*', '/siswa/:path*', '/pimpinan/:path*'] }
