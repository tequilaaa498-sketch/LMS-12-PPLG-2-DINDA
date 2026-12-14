import Link from 'next/link'
import { hapus } from '@/lib/actions'
import ConfirmDelete from './ConfirmDelete'

type DeletableModel = 'kelas' | 'user' | 'materi' | 'asesmen' | 'tugas'

type HapusProps = {
  model: DeletableModel
  id: number
  impact?: string
}

type StatItem = readonly [value: number, label: string]
export type TileItem = readonly [href: string, code: string, title: string, description: string]

export function Hapus({ model, id, impact = '' }: HapusProps) {
  const labels: Record<DeletableModel, string> = {
    kelas: 'kelas',
    user: 'akun',
    materi: 'materi',
    asesmen: 'asesmen',
    tugas: 'tugas',
  }
  const subject = labels[model]
  return (
    <ConfirmDelete
      action={hapus.bind(null, model, id)}
      message={`Hapus ${subject}? ${impact || 'Riwayat yang masih terhubung akan menghalangi penghapusan.'} Tindakan yang berhasil tidak dapat dibatalkan.`}
    />
  )
}

export function Stats({ items }: { items: readonly StatItem[] }) {
  return (
    <div className="stat-strip">
      {items.map(([number, label]) => (
        <div className="stat-chip" key={label}>
          <div className="ring">{number}</div>
          <div className="l">{label}</div>
        </div>
      ))}
    </div>
  )
}

export function Tiles({ items }: { items: readonly TileItem[] }) {
  return (
    <div className="tile-grid">
      {items.map(([href, code, title, description]) => (
        <Link href={href} className="tile" key={href}>
          <div className="icon">{code}</div>
          <h3>{title}</h3>
          <p>{description}</p>
        </Link>
      ))}
    </div>
  )
}

export const tgl = (date: Date | string): string =>
  new Date(date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
