'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { MenuItem } from '@/lib/menu'

type TabsProps = {
  tabs: readonly MenuItem[]
  label: string
}

export default function Tabs({ tabs, label }: TabsProps) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const navigationRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return
    const first = navigationRef.current?.querySelector<HTMLElement>('a, button')
    first?.focus()

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = navigationRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      if (!focusable?.length) return
      const firstItem = focusable[0]
      const lastItem = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  function isActive(href: string): boolean {
    if (pathname === href) return true
    if (['/admin', '/guru', '/siswa', '/pimpinan'].includes(href)) return false
    return pathname.startsWith(`${href}/`)
  }

  return (
    <div className="navigation">
      <button
        ref={triggerRef}
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="role-navigation"
        onClick={() => setOpen((current) => !current)}
      >
        <span aria-hidden="true">☰</span>
        <span>Menu</span>
      </button>
      {open && (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Tutup navigasi"
          onClick={() => {
            setOpen(false)
            triggerRef.current?.focus()
          }}
        />
      )}
      <nav
        ref={navigationRef}
        id="role-navigation"
        className={`side-nav${open ? ' open' : ''}`}
        aria-label={label}
        aria-hidden={!open && undefined}
      >
        <div className="nav-heading">
          <span>Navigasi</span>
          <button type="button" className="nav-close" onClick={() => setOpen(false)} aria-label="Tutup navigasi">×</button>
        </div>
        {tabs.map(([href, title]) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              className={`side-nav-link${active ? ' active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <span className="side-nav-indicator" aria-hidden="true" />
              {title}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
