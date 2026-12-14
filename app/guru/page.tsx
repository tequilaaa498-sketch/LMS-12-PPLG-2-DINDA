import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { Tiles, type TileItem } from '@/components/Ui'

export default async function Page() {
  const u = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const where = u.role === 'GURU' ? { guruId: u.id } : {}
  const tugas = await db.tugas.findMany({
    where, orderBy: { id: 'desc' }, take: 5,
    include: {
      kelas: { include: { _count: { select: { siswa: { where: { role: 'SISWA' } } } } } },
      _count: { select: { pengumpulan: { where: { praktik: false, siswa: { is: { role: 'SISWA' } } } } } },
    },
  })
  const tiles: TileItem[] = []
  if (u.role === 'GURU') tiles.push(['/guru/siswa', 'SK', 'Siswa & kelas', 'Lihat siswa di kelas yang ditugaskan.'])
  tiles.push(
    ['/guru/assessmen', 'AS', 'Assessmen', 'Kelola kuis dan ujian online.'],
    ['/guru/materi', 'MT', 'Materi', 'Bagikan materi dalam bentuk PDF atau tautan.'],
    ['/guru/tugas', 'TG', 'Tugas', 'Buat tugas dan tinjau submission.'],
  )

  return (
    <>
      <h2>{u.role === 'GURU' ? 'Dashboard guru' : `Dashboard ${u.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'} · pembelajaran`}</h2>
      <p className="sub">{u.role === 'GURU' ? 'Kelola pembelajaran pada kelas dan mapel yang ditugaskan kepada kamu.' : 'Akses pengelolaan pembelajaran seluruh sekolah.'}</p>
      <Tiles items={tiles} />
      <h3 className="sec">Tugas terbaru</h3>
      <table className="simple">
        <thead><tr><th>Judul tugas</th><th>Kelas</th><th>Terkumpul</th></tr></thead>
        <tbody>{tugas.map((t) => <tr key={t.id}><td>{t.judul}</td><td>{t.kelas.nama}</td><td>{t._count.pengumpulan} / {t.kelas._count.siswa}</td></tr>)}</tbody>
      </table>
    </>
  )
}
