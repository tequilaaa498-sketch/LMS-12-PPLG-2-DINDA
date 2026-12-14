import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { rekap } from '@/lib/rekap'

type PageProps = { searchParams: Promise<{ kelasId?: string | string[] }> }

export default async function Page({ searchParams }: PageProps) {
  const { kelasId } = await searchParams
  const u = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const assignments = u.role === 'GURU'
    ? await db.penugasan.findMany({ where: { guruId: u.id }, select: { kelasId: true, mapelId: true } })
    : []
  const kelas = await db.kelas.findMany({
    where: u.role === 'GURU' ? { id: { in: [...new Set(assignments.map((item) => item.kelasId))] } } : {},
    orderBy: { nama: 'asc' },
  })
  const rows = await rekap({
    ...(u.role === 'GURU' ? {
      guruId: u.id,
      kelasIds: [...new Set(assignments.map((item) => item.kelasId))],
      mapelIds: [...new Set(assignments.map((item) => item.mapelId))],
    } : {}),
    kelasId: typeof kelasId === 'string' && Number.isSafeInteger(Number(kelasId)) ? Number(kelasId) : undefined,
  })
  return (
    <>
      <h2>Generate nilai</h2>
      <p className="sub">{u.role === 'GURU' ? `Rekap nilai ${u.mapel || 'mapel yang ditugaskan'} — sesuai kelas dan mapel yang ditugaskan.` : 'Rekap nilai siswa seluruh sekolah.'}</p>
      <form className="form">
        <select name="kelasId" defaultValue={kelasId || ''}><option value="">Semua kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        <button className="btn">Generate</button>
      </form>
      <table className="simple">
        <thead><tr><th>Siswa</th><th>Kelas</th><th>Kuis</th><th>Ujian</th><th>Tugas</th><th>Rata-rata</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td>{r.siswa}</td><td>{r.kelas}</td><td>{r.kuis ?? '—'}</td><td>{r.ujian ?? '—'}</td><td>{r.tugas ?? '—'}</td><td>{r.rata ?? '—'}</td></tr>)}</tbody>
      </table>
    </>
  )
}
