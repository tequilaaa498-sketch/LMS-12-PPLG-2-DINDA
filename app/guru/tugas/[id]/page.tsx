import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { nilaiTugas } from '@/lib/actions'
import { tgl } from '@/components/Ui'
import { safeHttpUrl, safeMaterialUrl } from '@/lib/urls'

type PageProps = { params: Promise<{ id: string }> }

export default async function Page({ params }: PageProps) {
  const { id } = await params
  const u = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const t = await db.tugas.findUnique({
    where: { id: Number(id) },
    include: {
      guru: true,
      mapel: true,
      kelas: { include: { siswa: { where: { role: 'SISWA' }, orderBy: { nama: 'asc' } } } },
      pengumpulan: { where: { praktik: false } },
    },
  })
  if (!t || (u.role === 'GURU' && t.guruId !== u.id)) notFound()
  if (u.role === 'GURU' && (t.mapelId === null || !(await db.penugasan.findFirst({
    where: { guruId: u.id, kelasId: t.kelasId, mapelId: t.mapelId },
    select: { id: true },
  })))) notFound()
  const taskAttachment = t.lampiran ? safeMaterialUrl(t.lampiran) : null
  return (
    <>
      <h2>{t.judul}</h2>
      <p className="sub">{t.kelas.nama} · {t.mapel?.nama || 'Mapel belum dicatat'} — batas kumpul {tgl(t.batas)} · {t.guru.nama}</p>
      {t.deskripsi && <p>{t.deskripsi}</p>}
      {taskAttachment && <p><a className="pill done" href={taskAttachment} target="_blank" rel="noreferrer">Buka lampiran tugas</a></p>}
      <table className="simple">
        <thead><tr><th>Siswa</th><th>Kumpulan</th><th>Waktu kumpul</th><th>Nilai</th></tr></thead>
        <tbody>{t.kelas.siswa.map((s) => {
          const p = t.pengumpulan.find((x) => x.siswaId === s.id)
          const submittedLink = p?.link ? safeHttpUrl(p.link) : null
          return (
            <tr key={s.id}><td>{s.nama}</td>
              <td>{p ? <>{p.file && <a className="pill done" href={p.file} target="_blank" rel="noreferrer">PDF</a>} {submittedLink && <a className="pill done" href={submittedLink} target="_blank" rel="noreferrer">Link</a>}</> : 'Belum kumpul'}</td>
              <td>{p ? tgl(p.waktu) : '—'}</td>
              <td>{p && u.role === 'GURU' ? (
                <form action={nilaiTugas.bind(null, p.id)} className="inline">
                  <input name="nilai" type="number" min="0" max="100" step="0.1" defaultValue={p.nilai ?? ''} />
                  <button className="pill">Simpan</button>
                </form>) : p?.nilai ?? '—'}</td></tr>
          )
        })}</tbody>
      </table>
    </>
  )
}
