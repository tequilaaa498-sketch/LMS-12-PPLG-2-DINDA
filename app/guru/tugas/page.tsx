import Link from 'next/link'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { editTugas, tambahTugas } from '@/lib/actions'
import { Hapus, tgl } from '@/components/Ui'

export default async function Page() {
  const u = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const assignedClasses = u.role === 'GURU' ? { penugasan: { some: { guruId: u.id } } } : {}
  const ownedContent = u.role === 'GURU'
    ? { guruId: u.id, kelas: { penugasan: { some: { guruId: u.id } } }, mapel: { penugasan: { some: { guruId: u.id } } } }
    : {}
  const [kelas, list] = await Promise.all([
    db.kelas.findMany({ where: assignedClasses, orderBy: { nama: 'asc' } }),
    db.tugas.findMany({
      where: ownedContent, orderBy: { id: 'desc' },
      include: {
        mapel: true,
        kelas: {
          include: {
            _count: { select: { siswa: { where: { role: 'SISWA' } } } },
          },
        },
        _count: {
          select: {
            pengumpulan: { where: { praktik: false, siswa: { is: { role: 'SISWA' } } } },
          },
        },
      },
    }),
  ])
  const subjects = u.role === 'GURU'
    ? (await db.penugasan.findMany({ where: { guruId: u.id }, include: { kelas: true, mapel: true }, orderBy: [{ kelas: { nama: 'asc' } }, { mapel: { nama: 'asc' } }] }))
      .map((assignment) => ({ id: assignment.mapel.id, label: `${assignment.mapel.nama} · ${assignment.kelas.nama}` }))
    : (await db.mapel.findMany({ orderBy: { nama: 'asc' } })).map((subject) => ({ id: subject.id, label: subject.nama }))
  return (
    <>
      <h2>Tugas</h2>
      <p className="sub">{u.role === 'GURU' ? 'Buat tugas untuk kelas yang ditugaskan dan tinjau submission.' : 'Seluruh tugas dan submission sekolah.'}</p>
      <form action={tambahTugas} className="form">
        <input name="judul" placeholder="Judul tugas" required />
        <textarea name="deskripsi" placeholder="Instruksi tugas (opsional)" />
        <input name="lampiran" type="file" accept="application/pdf" aria-label="Lampiran tugas PDF (opsional)" />
        <select name="kelasId" required><option value="">Pilih kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        <select name="mapelId" required><option value="">Pilih mapel</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}</select>
        <input name="batas" type="datetime-local" required />
        <button className="btn">+ Buat tugas baru</button>
      </form>
      <table className="simple">
        <thead><tr><th>Judul</th><th>Kelas</th><th>Mapel</th><th>Batas kumpul</th><th>Terkumpul siswa</th><th></th><th></th></tr></thead>
        <tbody>{list.map((t) => {
          const dateTimeLocal = new Date(t.batas.getTime() - t.batas.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
          return (
            <tr key={t.id}><td>{t.judul}</td><td>{t.kelas.nama}</td><td>{t.mapel?.nama || '—'}</td><td>{tgl(t.batas)}</td><td>{t._count.pengumpulan} / {t.kelas._count.siswa}</td>
              <td><Link className="pill done" href={`/guru/tugas/${t.id}`}>Lihat &amp; nilai</Link></td>
              <td><details><summary className="pill">Edit</summary><form action={editTugas.bind(null, t.id)} className="form col edit-form">
                <label>Judul tugas<input name="judul" defaultValue={t.judul} required maxLength={180} /></label>
                <label>Instruksi<textarea name="deskripsi" defaultValue={t.deskripsi ?? ''} maxLength={5000} /></label>
                <label>Batas kumpul<input name="batas" type="datetime-local" defaultValue={dateTimeLocal} required /></label>
                <label>Ganti lampiran PDF<input name="lampiran" type="file" accept="application/pdf" /></label>
                {t.lampiran && <small>Lampiran sekarang tersimpan. Kosongkan file untuk mempertahankannya.</small>}
                <button className="btn">Simpan perubahan</button>
              </form></details></td>
              <td><Hapus model="tugas" id={t.id} /></td></tr>
          )
        })}</tbody>
      </table>
    </>
  )
}
