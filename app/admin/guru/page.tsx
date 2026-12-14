import Link from 'next/link'
import { db } from '@/lib/db'
import { hapusMaster, hapusPenugasan, renameMaster, tambahMapel, tambahPenugasan, tambahUser } from '@/lib/actions'
import { Hapus } from '@/components/Ui'
import ConfirmDelete from '@/components/ConfirmDelete'

export default async function Page() {
  const [guru, kelas, mapel, assignments] = await Promise.all([
    db.user.findMany({ where: { role: 'GURU' }, orderBy: { nama: 'asc' } }),
    db.kelas.findMany({ orderBy: { nama: 'asc' } }),
    db.mapel.findMany({ orderBy: { nama: 'asc' } }),
    db.penugasan.findMany({ include: { guru: true, kelas: true, mapel: true }, orderBy: [{ kelas: { nama: 'asc' } }, { guru: { nama: 'asc' } }] }),
  ])
  return (
    <>
      <h2>Guru & pelajaran</h2>
      <p className="sub">Data guru dan mata pelajaran yang diampu.</p>
      <form action={tambahUser.bind(null, 'GURU')} className="form">
        <input name="nama" placeholder="Nama guru" required />
        <input name="nik" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} placeholder="NIK (16 digit)" required />
        <input name="email" type="email" placeholder="Email" required />
        <input name="mapel" placeholder="Mata pelajaran" required />
        <input name="password" type="password" minLength={12} placeholder="Password (minimal 12 karakter)" required />
        <button className="btn">+ Tambah guru</button>
      </form>
      <div className="overflow"><table className="simple">
        <thead><tr><th>Nama guru</th><th>NIK</th><th>Mata pelajaran</th><th>Email</th><th></th><th></th></tr></thead>
        <tbody>{guru.map((g) => <tr key={g.id}><td>{g.nama}</td><td>{g.nik || '—'}</td><td>{g.mapel}</td><td>{g.email}</td><td><Link className="pill done" href={`/admin/user/${g.id}`}>Edit</Link></td><td><Hapus model="user" id={g.id} /></td></tr>)}</tbody>
      </table></div>
      <h3 className="sec">Mata pelajaran</h3>
      <form action={tambahMapel} className="form">
        <input name="nama" placeholder="Nama mata pelajaran" maxLength={80} required />
        <button className="btn">+ Tambah mapel</button>
      </form>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Nama mapel</th><th></th></tr></thead>
          <tbody>{mapel.map((subject) => (
            <tr key={subject.id}>
              <td><form action={renameMaster.bind(null, 'mapel', subject.id)} className="inline"><input name="nama" defaultValue={subject.nama} maxLength={80} required /><button className="pill">Simpan</button></form></td>
              <td><ConfirmDelete action={hapusMaster.bind(null, 'mapel', subject.id)} message={`Hapus mapel ${subject.nama}? Penugasan atau konten yang masih menggunakannya akan menghalangi tindakan ini.`} /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>

      <h3 className="sec">Penugasan kelas + Guru + mapel</h3>
      <p className="sub">Penugasan unik. Menghapus relasi hanya melepas Guru dari satu kelas/mapel; akun dan penugasan lain tetap.</p>
      <form action={tambahPenugasan} className="form">
        <select name="guruId" required><option value="">Pilih Guru</option>{guru.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select>
        <select name="kelasId" required><option value="">Pilih kelas</option>{kelas.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select>
        <select name="mapelId" required><option value="">Pilih mapel</option>{mapel.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select>
        <button className="btn">Simpan penugasan</button>
      </form>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Guru</th><th>Kelas</th><th>Mapel</th><th></th></tr></thead>
          <tbody>{assignments.map((item) => (
            <tr key={item.id}>
              <td>{item.guru.nama}</td><td>{item.kelas.nama}</td><td>{item.mapel.nama}</td>
              <td><ConfirmDelete action={hapusPenugasan.bind(null, item.id)} message={`Lepas penugasan ${item.guru.nama} dari ${item.kelas.nama} · ${item.mapel.nama}? Akun dan penugasan lain tidak berubah.`} /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
