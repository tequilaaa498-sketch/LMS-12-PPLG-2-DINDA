import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'

export default async function Page() {
  await requireRole('KEPSEK', 'KURIKULUM')
  const classes = await db.kelas.findMany({
    include: {
      wali: { select: { nama: true } },
      rombel: { include: { tingkat: { include: { jurusan: true } } } },
      _count: { select: { siswa: true, materi: true, tugas: true, asesmen: true, penugasan: true } },
    },
    orderBy: { nama: 'asc' },
  })

  return (
    <>
      <h2>Pemantauan kelas</h2>
      <p className="sub">Daftar kelas dan ringkasan aktivitas pembelajaran. Data hanya dapat dilihat.</p>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Kelas</th><th>Jurusan</th><th>Wali kelas</th><th>Siswa</th><th>Guru/mapel</th><th>Materi</th><th>Tugas</th><th>Asesmen</th></tr></thead>
          <tbody>{classes.map((item) => (
            <tr key={item.id}>
              <td>{item.rombel ? `${item.rombel.tingkat.nama} ${item.rombel.tingkat.jurusan.nama} ${item.rombel.nama}` : item.nama}</td>
              <td>{item.rombel?.tingkat.jurusan.nama || item.jurusan}</td>
              <td>{item.wali?.nama || '—'}</td>
              <td>{item._count.siswa}</td>
              <td>{item._count.penugasan}</td>
              <td>{item._count.materi}</td>
              <td>{item._count.tugas}</td>
              <td>{item._count.asesmen}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
