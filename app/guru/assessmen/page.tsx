import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { editAsesmen, tambahAsesmen } from '@/lib/actions'
import { Hapus } from '@/components/Ui'
import { parseQuestionOptions, serializeAssessmentQuestions } from '@/lib/assessment'

export default async function Page() {
  const u = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const assignedClasses = u.role === 'GURU' ? { penugasan: { some: { guruId: u.id } } } : {}
  const ownedContent = u.role === 'GURU'
    ? { guruId: u.id, kelas: { penugasan: { some: { guruId: u.id } } }, mapel: { penugasan: { some: { guruId: u.id } } } }
    : {}
  const [kelas, list] = await Promise.all([
    db.kelas.findMany({ where: assignedClasses, orderBy: { nama: 'asc' } }),
    db.asesmen.findMany({
      where: ownedContent, orderBy: { id: 'desc' },
      include: {
        mapel: true,
        kelas: {
          include: {
            _count: { select: { siswa: { where: { role: 'SISWA' } } } },
          },
        },
        _count: { select: { percobaan: { where: { praktik: false, siswa: { is: { role: 'SISWA' } } } }, soal: true } },
        soal: { orderBy: { id: 'asc' } },
      },
    }),
  ])
  const subjects = u.role === 'GURU'
    ? (await db.penugasan.findMany({ where: { guruId: u.id }, include: { kelas: true, mapel: true }, orderBy: [{ kelas: { nama: 'asc' } }, { mapel: { nama: 'asc' } }] }))
      .map((assignment) => ({ id: assignment.mapel.id, label: `${assignment.mapel.nama} · ${assignment.kelas.nama}` }))
    : (await db.mapel.findMany({ orderBy: { nama: 'asc' } })).map((subject) => ({ id: subject.id, label: subject.nama }))
  return (
    <>
      <h2>Assessmen</h2>
      <p className="sub">{u.role === 'GURU' ? 'Kuis dan ujian untuk kelas serta mapel yang ditugaskan. Kunci jawaban hanya tampil di mode pengelolaan.' : 'Seluruh asesmen sekolah. Gunakan tautan Detail untuk mengelola soal dan melihat hasil.'}</p>
      <form action={tambahAsesmen} className="form col">
        <input name="judul" placeholder="Judul, mis. Kuis Aljabar Bab 3" required />
        <select name="tipe"><option value="KUIS">Kuis</option><option value="UJIAN">Ujian</option></select>
        <select name="kelasId" required><option value="">Pilih kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        <select name="mapelId" required><option value="">Pilih mapel</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}</select>
        <textarea name="soal" required placeholder={'Satu soal per baris:\npertanyaan | opsi A | opsi B | opsi C | kunci\nBerapa x pada 2x + 4 = 10? | 2 | 3 | 4 | B'} />
        <button className="btn">+ Buat assessmen</button>
      </form>
      <table className="simple">
        <thead><tr><th>Judul</th><th>Tipe</th><th>Kelas</th><th>Mapel</th><th>Soal</th><th>Percobaan siswa</th><th>Detail</th><th></th></tr></thead>
        <tbody>{list.map((a) => (
          <tr key={a.id}><td>{a.judul}</td><td>{a.tipe === 'KUIS' ? 'Kuis' : 'Ujian'}</td><td>{a.kelas.nama}</td><td>{a.mapel?.nama || '—'}</td><td>{a._count.soal}</td>
            <td>{a._count.percobaan} / {a.kelas._count.siswa}</td><td><a className="pill done" href={`/guru/assessmen/${a.id}`}>Detail</a></td>
            <td><details><summary className="pill">Edit</summary><form action={editAsesmen.bind(null, a.id)} className="form col edit-form">
              <label>Judul asesmen<input name="judul" defaultValue={a.judul} required maxLength={180} /></label>
              <label>Jenis asesmen<select name="tipe" defaultValue={a.tipe}><option value="KUIS">Kuis</option><option value="UJIAN">Ujian</option></select></label>
              <label>Soal (satu per baris: pertanyaan | opsi A | opsi B | kunci)
                <textarea name="soal" required defaultValue={serializeAssessmentQuestions(a.soal.map((question) => ({
                  teks: question.teks,
                  opsi: parseQuestionOptions(question.opsi),
                  kunci: question.kunci,
                })))} />
              </label>
              <button className="btn">Simpan perubahan</button>
              {a._count.percobaan > 0 && <small>Soal dan jenis asesmen terkunci karena sudah ada percobaan.</small>}
            </form></details></td>
            <td><Hapus model="asesmen" id={a.id} /></td></tr>
        ))}</tbody>
      </table>
    </>
  )
}
