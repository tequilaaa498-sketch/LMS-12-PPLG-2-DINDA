import Link from 'next/link'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { usesPrivatePractice } from '@/lib/permissions'

export default async function Page() {
  const u = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  const list = await db.asesmen.findMany({
    where: u.role === 'SISWA' ? { kelasId: u.kelasId ?? -1 } : {},
    include: { guru: true, mapel: true, percobaan: { where: { siswaId: u.id, praktik: usesPrivatePractice(u.role) } }, _count: { select: { soal: true } } },
    orderBy: { id: 'desc' },
  })
  return (
    <>
      <h2>Assessmen</h2>
      <p className="sub">{u.role === 'SISWA' ? 'Kuis dan ujian untuk kelasmu; setiap asesmen hanya bisa dikerjakan sekali.' : `Daftar seluruh asesmen. Percobaan dilakukan sebagai akun ${u.role === 'ADMIN' ? 'Admin' : 'Super Admin'} dan terpisah dari performa siswa.`}</p>
      <table className="simple">
        <thead><tr><th>Judul</th><th>Tipe</th><th>Mapel</th><th>Soal</th><th>Status</th></tr></thead>
        <tbody>{list.map((a) => (
          <tr key={a.id}><td>{a.judul}</td><td>{a.tipe === 'KUIS' ? 'Kuis' : 'Ujian'}</td><td>{a.mapel?.nama || a.guru.mapel || '—'}</td><td>{a._count.soal}</td>
            <td>{a.percobaan[0] ? <Link className="pill done" href={`/siswa/assessmen/${a.id}`}>Hasil: {a.percobaan[0].nilai}</Link> : <Link className="pill" href={`/siswa/assessmen/${a.id}`}>Kerjakan</Link>}</td></tr>
        ))}</tbody>
      </table>
    </>
  )
}
