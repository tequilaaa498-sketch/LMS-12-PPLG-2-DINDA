import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'

export default async function Page() {
  const user = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const kelas = user.role === 'GURU'
    ? await db.kelas.findMany({ where: { penugasan: { some: { guruId: user.id } } }, select: { id: true } })
    : await db.kelas.findMany({ select: { id: true } })
  const siswa = await db.user.findMany({
    where: { role: 'SISWA', kelasId: { in: kelas.map((item) => item.id) } },
    include: { kelas: true },
    orderBy: [{ kelasId: 'asc' }, { nama: 'asc' }],
  })
  return (
    <>
      <h2>Siswa & kelas</h2>
      <p className="sub">{user.role === 'GURU' ? 'Daftar siswa hanya pada kelas yang ditugaskan kepada Guru.' : 'Daftar siswa sekolah.'}</p>
      <table className="simple">
        <thead><tr><th>Nama</th><th>Kelas</th><th>Email</th></tr></thead>
        <tbody>{siswa.map((s) => <tr key={s.id}><td>{s.nama}</td><td>{s.kelas?.nama || '—'}</td><td>{s.email}</td></tr>)}</tbody>
      </table>
    </>
  )
}
