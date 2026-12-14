import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { Stats, Tiles } from '@/components/Ui'

export default async function Page() {
  const user = await requireRole('ADMIN', 'SUPER_ADMIN')
  const [k, s, g, p, m, t, a] = await Promise.all([
    db.kelas.count(),
    db.user.count({ where: { role: 'SISWA' } }),
    db.user.count({ where: { role: 'GURU' } }),
    db.user.count({ where: { role: { in: ['KEPSEK', 'KURIKULUM'] } } }),
    db.materi.count(),
    db.tugas.count(),
    db.asesmen.count(),
  ])
  return (
    <>
      <h2>{user.role === 'SUPER_ADMIN' ? 'Dashboard Super Admin' : 'Dashboard Admin'}</h2>
      <p className="sub">{user.role === 'SUPER_ADMIN' ? 'Ringkasan data seluruh sekolah dan akses pengelolaan.' : 'Kelola data master sekolah dan akun operasional.'}</p>
      <Stats items={[[k, 'Total kelas'], [s, 'Total siswa'], [g, 'Total guru'], [p, 'Akun pimpinan'], [m, 'Materi'], [t, 'Tugas'], [a, 'Asesmen']]} />
      <Tiles items={[
        ['/admin/kelas', 'KS', 'Manajemen kelas & siswa', 'Kelola kelas, rombel, tingkat, jurusan, dan siswa.'],
        ['/admin/guru', 'GP', 'Guru, mapel & penugasan', 'Kelola akun Guru, mata pelajaran, dan penugasan kelas.'],
        ['/admin/akun/kepsek', 'A', 'Akun kepsek', 'Buat dan kelola akun kepala sekolah.'],
        ['/admin/akun/kurikulum', 'KU', 'Akun kurikulum', 'Buat dan kelola akun tim kurikulum.'],
        ['/guru/materi', 'MT', 'Materi', 'Lihat dan kelola materi di seluruh kelas.'],
        ['/guru/tugas', 'TG', 'Tugas & submission', 'Lihat dan kelola tugas serta kumpulan.'],
        ['/guru/assessmen', 'AS', 'Ujian & kuis', 'Lihat dan kelola asesmen, soal, dan percobaan.'],
        ['/api/rekap', 'NL', 'Unduh laporan nilai', 'Unduh rekap akademik siswa.'],
      ]} />
    </>
  )
}
