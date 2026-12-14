import { requireRole } from '@/lib/auth'
import { Tiles } from '@/components/Ui'

export default async function Page() {
  const u = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  return (
    <>
      <h2>Dashboard siswa</h2>
      <p className="sub">{u.role === 'SISWA' && u.kelas ? `Kelas ${u.kelas.nama} — ` : ''}{u.role === 'SUPER_ADMIN' ? 'Percobaan pembelajaran ini menggunakan identitas Super Admin dan tidak dihitung sebagai nilai siswa.' : 'Akses materi, kerjakan tugas, dan pantau nilai kamu.'}</p>
      <Tiles items={[
        ['/siswa/materi', 'MT', 'Materi', 'Lihat materi pelajaran yang dibagikan guru.'],
        ['/siswa/assessmen', 'AS', 'Assessmen', 'Kerjakan kuis dan ujian online.'],
        ['/siswa/tugas', 'TP', 'Tugas & projek', 'Kumpulkan tugas lewat upload PDF atau tautan.'],
        ['/siswa/nilai', 'NL', 'Nilai', 'Pantau rekap nilai kamu.'],
      ]} />
    </>
  )
}
