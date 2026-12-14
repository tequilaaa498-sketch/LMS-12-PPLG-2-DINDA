import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { kumpulTugas } from '@/lib/actions'
import { tgl } from '@/components/Ui'
import { safeHttpUrl, safeMaterialUrl } from '@/lib/urls'
import { usesPrivatePractice } from '@/lib/permissions'

export default async function Page() {
  const u = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  const list = await db.tugas.findMany({
    where: u.role === 'SISWA' ? { kelasId: u.kelasId ?? -1 } : {},
    include: { guru: true, kelas: true, mapel: true, pengumpulan: { where: { siswaId: u.id, praktik: usesPrivatePractice(u.role) } } },
    orderBy: { batas: 'desc' },
  })
  return (
    <>
      <h2>Tugas & projek</h2>
      <p className="sub">{u.role === 'SISWA' ? 'Kumpulkan PDF atau tautan sebelum batas waktu.' : `Submission di sini tercatat atas akun ${u.role === 'ADMIN' ? 'Admin' : 'Super Admin'} dan tidak menjadi nilai siswa.`}</p>
      {list.map((t) => {
        const p = t.pengumpulan[0]
        const lewat = new Date() > t.batas
        const taskAttachment = t.lampiran ? safeMaterialUrl(t.lampiran) : null
        const submittedLink = p?.link ? safeHttpUrl(p.link) : null
        return (
          <div className="card" key={t.id}>
            <h3 style={{ margin: '0 0 4px' }}>{t.judul}</h3>
            <p className="sub" style={{ margin: '0 0 12px' }}>{t.mapel?.nama || t.guru.mapel || t.guru.nama} · Kelas {t.kelas.nama} · batas kumpul {tgl(t.batas)}{lewat && ' (sudah lewat)'}</p>
            {t.deskripsi && <p>{t.deskripsi}</p>}
            {taskAttachment && <p><a className="pill done" href={taskAttachment} target="_blank" rel="noreferrer">Buka lampiran</a></p>}
            {p && <p style={{ fontSize: 13 }}><span className="pill done">Terkumpul {tgl(p.waktu)}</span> {p.nilai != null ? <span className="pill done">Nilai: {p.nilai}</span> : <span className="pill">Belum dinilai</span>}</p>}
            {p?.file && <p><a className="pill done" href={p.file} target="_blank" rel="noreferrer">Buka file kiriman</a></p>}
            {submittedLink && <p><a className="pill done" href={submittedLink} target="_blank" rel="noreferrer">Buka tautan kiriman</a></p>}
            {!lewat && (
              <form action={kumpulTugas.bind(null, t.id)} className="form" style={{ marginBottom: 0 }}>
                <input name="file" type="file" accept="application/pdf" />
                <input name="link" placeholder="Atau tempel link (opsional)" />
                <button className="btn">{p ? 'Kumpulkan ulang' : 'Kumpulkan tugas'}</button>
              </form>
            )}
          </div>
        )
      })}
    </>
  )
}
