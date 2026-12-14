import { db } from '@/lib/db'
import { rekap } from '@/lib/rekap'
import { Stats, Tiles } from '@/components/Ui'
import { requireRole } from '@/lib/auth'

export default async function Page() {
  const user = await requireRole('KEPSEK', 'KURIKULUM')
  const [kelas, siswa, guru, mapel, asesmen, tugas, materi, rows, recentUsers] = await Promise.all([
    db.kelas.count(),
    db.user.count({ where: { role: 'SISWA' } }),
    db.user.count({ where: { role: 'GURU' } }),
    db.mapel.count(),
    db.asesmen.count(),
    db.tugas.count(),
    db.materi.count(),
    rekap(),
    db.user.findMany({
      where: { role: { in: ['SISWA', 'GURU'] } },
      select: { id: true, nama: true, email: true, role: true },
      orderBy: { id: 'desc' },
      take: 5,
    }),
  ])
  const averages = rows.flatMap((row) => row.rata === null ? [] : [row.rata])
  const average = averages.length
    ? Math.round((averages.reduce((sum, score) => sum + score, 0) / averages.length) * 10) / 10
    : '—'

  return (
    <>
      <h2>Dashboard {user.role === 'KEPSEK' ? 'Kepala Sekolah' : 'Kurikulum'}</h2>
      <p className="sub">Ringkasan pembelajaran sekolah. Semua halaman pada area ini bersifat pantau (read-only).</p>
      <Stats items={[
        [kelas, 'Kelas'], [siswa, 'Siswa'], [guru, 'Guru'], [mapel, 'Mata pelajaran'],
        [asesmen, 'Asesmen'], [tugas, 'Tugas'], [materi, 'Materi'],
      ]} />
      <p className="card"><strong>Rata-rata akademik:</strong> {average}</p>
      <Tiles items={[
        ['/pimpinan/kelas', 'KL', 'Kelas', 'Pantau jumlah siswa dan aktivitas pembelajaran per kelas.'],
        ['/pimpinan/akun', 'AK', 'Daftar akun', 'Lihat daftar Siswa dan Guru yang terdaftar.'],
        ['/pimpinan/mapel', 'MP', 'Mata pelajaran', 'Lihat mapel dan penugasan Guru.'],
        ['/pimpinan/asesmen', 'AS', 'Asesmen', 'Pantau asesmen berdasarkan Guru.'],
        ['/pimpinan/nilai', 'NL', 'Performa akademik', 'Lihat rekap nilai dan unduh laporan.'],
      ]} />
      <h3 className="sec">Akun terbaru</h3>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Nama</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>{recentUsers.map((account) => (
            <tr key={account.id}><td>{account.nama}</td><td>{account.email}</td><td>{account.role}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
