import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'

export default async function Page() {
  await requireRole('KEPSEK', 'KURIKULUM')
  const subjects = await db.mapel.findMany({
    include: { _count: { select: { penugasan: true, materi: true, tugas: true, asesmen: true } } },
    orderBy: { nama: 'asc' },
  })

  return (
    <>
      <h2>Mata pelajaran</h2>
      <p className="sub">Daftar mapel beserta ringkasan penugasan dan kontennya.</p>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Mata pelajaran</th><th>Penugasan Guru</th><th>Materi</th><th>Tugas</th><th>Asesmen</th></tr></thead>
          <tbody>{subjects.map((subject) => (
            <tr key={subject.id}>
              <td>{subject.nama}</td>
              <td>{subject._count.penugasan}</td>
              <td>{subject._count.materi}</td>
              <td>{subject._count.tugas}</td>
              <td>{subject._count.asesmen}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
