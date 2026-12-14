'use client'

import type { FormEvent, FormHTMLAttributes } from 'react'

type ConfirmDeleteProps = {
  action: NonNullable<FormHTMLAttributes<HTMLFormElement>['action']>
  message: string
}

export default function ConfirmDelete({ action, message }: ConfirmDeleteProps) {
  function confirmDelete(event: FormEvent<HTMLFormElement>): void {
    if (!window.confirm(message)) event.preventDefault()
  }

  return (
    <form action={action} onSubmit={confirmDelete}>
      <button className="pill" type="submit">Hapus</button>
    </form>
  )
}
