import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'

type PageProps = { searchParams: Promise<{ guruId?: string }> }

export default async function Page({ searchParams }: PageProps) {
  await requireRole('KEPSEK', 'KURIKULUM')
  const params = await searchParams
  const parsedGuruId = typeof params.guruId === 'string' ? Number(params.guruId) : undefined
  const guruId = parsedGuruId && Number.isSafeInteger(parsedGuruId) && parsedGuruId > 0 ? parsedGuruId : undefined
  const [teachers, assessments] = await Promise.all([
    db.user.findMany({ where: { role: 'GURU' }, select: { id: true, nama: true }, orderBy: { nama: 'asc' } }),
    db.asesmen.findMany({
      where: guruId ? { guruId } : undefined,
      include: {
        guru: { select: { nama: true } },
        kelas: { select: { nama: true } },
        mapel: { select: { nama: true } },
        _count: { select: { soal: true, percobaan: true } },
      },
      orderBy: [{ guru: { nama: 'asc' } }, { id: 'desc' }],
    }),
  ])

  return (
    <>
      <h2>Pemantauan asesmen</h2>
      <p className="sub">Lihat asesmen, Guru pembuat, kelas tujuan, dan ringkasan pengerjaan. Tidak ada tindakan edit atau penilaian di area ini.</p>
      <form className="form" method="get">
        <select name="guruId" defaultValue={guruId || ''}>
          <option value="">Semua Guru</option>
          {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.nama}</option>)}
        </select>
        <button className="btn">Tampilkan</button>
      </form>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Asesmen</th><th>Tipe</th><th>Guru</th><th>Kelas</th><th>Mapel</th><th>Soal</th><th>Percobaan</th></tr></thead>
          <tbody>{assessments.map((assessment) => (
            <tr key={assessment.id}>
              <td>{assessment.judul}</td>
              <td>{assessment.tipe}</td>
              <td>{assessment.guru.nama}</td>
              <td>{assessment.kelas.nama}</td>
              <td>{assessment.mapel?.nama || '—'}</td>
              <td>{assessment._count.soal}</td>
              <td>{assessment._count.percobaan}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
