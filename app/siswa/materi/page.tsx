import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { safeMaterialUrl } from '@/lib/urls'

export default async function Page() {
  const u = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  const materi = await db.materi.findMany({
    where: u.role === 'SISWA' ? { kelasId: u.kelasId ?? -1 } : {},
    include: { guru: true, kelas: true, mapel: true },
    orderBy: { id: 'desc' },
  })
  return (
    <>
      <h2>Materi</h2>
      <p className="sub">{u.role === 'SISWA' ? 'Materi yang dibagikan guru untuk kelasmu.' : 'Materi seluruh sekolah; membuka materi tidak mengubah keanggotaan atau nilai siswa.'}</p>
      <table className="simple">
        <thead><tr><th>Judul</th><th>Mata pelajaran</th><th>Kelas</th><th>Tipe</th><th></th></tr></thead>
        <tbody>{materi.map((m) => {
          const href = safeMaterialUrl(m.url)
          return (
            <tr key={m.id}><td>{m.judul}</td><td>{m.mapel?.nama || m.guru.mapel || '—'}</td><td>{m.kelas.nama}</td><td>{m.tipe}</td><td>{href ? <a className="pill done" href={href} target="_blank" rel="noreferrer">Buka</a> : 'Tautan tidak aman'}</td></tr>
          )
        })}</tbody>
      </table>
    </>
  )
}
