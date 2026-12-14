import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { editKelas, masukkanSiswa, keluarkanSiswa } from '@/lib/actions'

type PageProps = { params: Promise<{ id: string }> }

export default async function Page({ params }: PageProps) {
  const { id } = await params
  const k = await db.kelas.findUnique({
    where: { id: Number(id) },
    include: { siswa: { orderBy: { nama: 'asc' } }, rombel: true },
  })
  if (!k) notFound()
  const [guru, lepas, rombel] = await Promise.all([
    db.user.findMany({ where: { role: 'GURU' }, orderBy: { nama: 'asc' } }),
    db.user.findMany({ where: { role: 'SISWA', kelasId: null }, orderBy: { nama: 'asc' } }),
    db.rombel.findMany({ include: { tingkat: { include: { jurusan: true } } }, orderBy: [{ tingkat: { jurusan: { nama: 'asc' } } }, { tingkat: { nama: 'asc' } }, { nama: 'asc' }] }),
  ])
  return (
    <>
      <h2>{k.nama}</h2>
      <p className="sub">{k.deskripsi || 'Belum ada deskripsi.'}</p>

      <h3 className="sec">Edit kelas</h3>
      <form action={editKelas.bind(null, k.id)} className="form">
        <input name="nama" defaultValue={k.nama} required />
        <input name="jurusan" defaultValue={k.jurusan} required />
        <select name="rombelId" defaultValue={k.rombelId ?? ''}><option value="">Kelas lama tanpa relasi rombel</option>{rombel.map((r) => <option key={r.id} value={r.id}>{r.tingkat.nama} {r.tingkat.jurusan.nama} {r.nama}</option>)}</select>
        <select name="waliId" defaultValue={k.waliId ?? ''}><option value="">Wali kelas (kosong)</option>{guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}</select>
        <input name="deskripsi" defaultValue={k.deskripsi ?? ''} placeholder="Deskripsi" />
        <button className="btn">Simpan</button>
      </form>

      <h3 className="sec">Siswa ({k.siswa.length})</h3>
      <form action={masukkanSiswa.bind(null, k.id)} className="form">
        <select name="siswaId" required><option value="">Tambah siswa yang belum punya kelas</option>{lepas.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}</select>
        <button className="btn">+ Masukkan</button>
      </form>
      <table className="simple">
        <thead><tr><th>Nama</th><th>Email</th><th></th></tr></thead>
        <tbody>{k.siswa.map((s) => (
          <tr key={s.id}><td>{s.nama}</td><td>{s.email}</td>
            <td><form action={keluarkanSiswa.bind(null, s.id)}><button className="pill">Keluarkan</button></form></td></tr>
        ))}</tbody>
      </table>
    </>
  )
}
