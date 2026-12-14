import type { ReactNode } from 'react'
import Link from 'next/link'
import Tabs from './Tabs'
import { MENU, LABEL } from '@/lib/menu'
import { logout } from '@/lib/actions'
import type { SessionUser } from '@/lib/auth'

type ShellProps = {
  user: SessionUser
  children: ReactNode
}

export default function Shell({ user, children }: ShellProps) {
  const initials = user.nama.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link className="app-brand" href="/" aria-label="LMS Sekolah, halaman utama">
          <span className="app-brand-mark" aria-hidden="true">L</span>
          <span>LMS <em>Sekolah</em></span>
        </Link>
        <Tabs tabs={MENU[user.role]} label={`Navigasi ${LABEL[user.role]}`} />
        <div className="app-account">
          <span className="app-avatar" aria-hidden="true">{initials || 'U'}</span>
          <span className="app-account-text">
            <strong>{user.nama}</strong>
            <small>{LABEL[user.role]}</small>
          </span>
          <form action={logout}>
            <button className="app-logout" type="submit">Keluar</button>
          </form>
        </div>
      </header>
      <div className="app-frame">
        <main className="app-main" id="main-content">
          <div className="app-content">{children}</div>
          <footer className="app-footer">
            <span>LMS Sekolah</span>
            <small>© {new Date().getFullYear()} LMS Sekolah</small>
          </footer>
        </main>
      </div>
    </div>
  )
}
