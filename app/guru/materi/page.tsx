import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { editMateri, tambahMateri } from '@/lib/actions'
import { Hapus } from '@/components/Ui'
import { safeMaterialUrl } from '@/lib/urls'

export default async function Page() {
  const u = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const assignedClasses = u.role === 'GURU' ? { penugasan: { some: { guruId: u.id } } } : {}
  const ownedContent = u.role === 'GURU'
    ? { guruId: u.id, kelas: { penugasan: { some: { guruId: u.id } } }, mapel: { penugasan: { some: { guruId: u.id } } } }
    : {}
  const [kelas, materi] = await Promise.all([
    db.kelas.findMany({ where: assignedClasses, orderBy: { nama: 'asc' } }),
    db.materi.findMany({ where: ownedContent, include: { kelas: true, guru: true, mapel: true }, orderBy: { id: 'desc' } }),
  ])
  const subjects = u.role === 'GURU'
    ? (await db.penugasan.findMany({ where: { guruId: u.id }, include: { kelas: true, mapel: true }, orderBy: [{ kelas: { nama: 'asc' } }, { mapel: { nama: 'asc' } }] }))
      .map((assignment) => ({ id: assignment.mapel.id, label: `${assignment.mapel.nama} · ${assignment.kelas.nama}` }))
    : (await db.mapel.findMany({ orderBy: { nama: 'asc' } })).map((subject) => ({ id: subject.id, label: subject.nama }))
  return (
    <>
      <h2>Upload materi</h2>
      <p className="sub">{u.role === 'GURU' ? 'Materi untuk kelas yang ditugaskan. PDF maksimal 10 MB atau tautan HTTP(S).' : 'Materi seluruh sekolah. PDF maksimal 10 MB atau tautan HTTP(S).'}</p>
      <form action={tambahMateri} className="form col">
        <input name="judul" placeholder="Judul materi, mis. Bab 3 - Persamaan Kuadrat" required />
        <select name="kelasId" required><option value="">Pilih kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        <select name="mapelId" required><option value="">Pilih mapel</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}</select>
        <select name="tipe"><option value="PDF">Tipe: PDF</option><option value="LINK">Tipe: Link</option></select>
        <input name="file" type="file" accept="application/pdf" />
        <input name="link" placeholder="…atau tempel URL (jika tipe Link)" />
        <button className="btn">Simpan materi</button>
      </form>
      <table className="simple">
        <thead><tr><th>Judul</th><th>Kelas</th><th>Mapel</th><th>Tipe</th><th>Guru</th><th></th><th></th></tr></thead>
        <tbody>{materi.map((m) => {
          const href = safeMaterialUrl(m.url)
          return (
            <tr key={m.id}><td>{m.judul}</td><td>{m.kelas.nama}</td><td>{m.mapel?.nama || '—'}</td><td>{m.tipe}</td>
              <td>{m.guru.nama}</td><td>{href ? <a className="pill done" href={href} target="_blank" rel="noreferrer">Buka</a> : 'Tautan tidak aman'}</td>
              <td><details><summary className="pill">Edit</summary><form action={editMateri.bind(null, m.id)} className="form col edit-form">
                <label>Judul materi<input name="judul" defaultValue={m.judul} required maxLength={180} /></label>
                <label>Jenis materi<select name="tipe" defaultValue={m.tipe === 'LINK' ? 'LINK' : 'PDF'}><option value="PDF">PDF</option><option value="LINK">Tautan</option></select></label>
                <label>Ganti PDF<input name="file" type="file" accept="application/pdf" /></label>
                <label>Tautan (kosongkan untuk mempertahankan tautan lama)<input name="link" defaultValue={m.tipe === 'LINK' ? m.url : ''} type="url" /></label>
                <button className="btn">Simpan perubahan</button>
              </form></details></td>
              <td><Hapus model="materi" id={m.id} /></td></tr>
          )
        })}</tbody>
      </table>
    </>
  )
}
