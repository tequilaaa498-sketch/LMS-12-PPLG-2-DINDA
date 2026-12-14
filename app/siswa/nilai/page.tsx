import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { rekap } from '@/lib/rekap'

export default async function Page() {
  const u = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  if (u.role !== 'SISWA') {
    const [attempts, submissions] = await Promise.all([
      db.percobaan.findMany({
        where: { siswaId: u.id, praktik: true },
        include: { asesmen: { include: { kelas: true } } },
        orderBy: { id: 'desc' },
      }),
      db.pengumpulan.findMany({
        where: { siswaId: u.id, praktik: true },
        include: { tugas: { include: { kelas: true } } },
        orderBy: { waktu: 'desc' },
      }),
    ])
    return (
      <>
        <h2>Riwayat percobaan {u.role === 'ADMIN' ? 'Admin' : 'Super Admin'}</h2>
        <p className="sub">Nilai dan submission ini hanya milik akun {u.role === 'ADMIN' ? 'Admin' : 'Super Admin'} dan tidak masuk ke performa siswa.</p>
        <h3 className="sec">Asesmen</h3>
        <table className="simple">
          <thead><tr><th>Asesmen</th><th>Kelas tujuan</th><th>Tipe</th><th>Nilai</th></tr></thead>
          <tbody>{attempts.map((item) => <tr key={item.id}><td>{item.asesmen.judul}</td><td>{item.asesmen.kelas.nama}</td><td>{item.asesmen.tipe}</td><td>{item.nilai}</td></tr>)}</tbody>
        </table>
        <h3 className="sec">Tugas</h3>
        <table className="simple">
          <thead><tr><th>Tugas</th><th>Kelas tujuan</th><th>Dikirim</th><th>Nilai</th></tr></thead>
          <tbody>{submissions.map((item) => <tr key={item.id}><td>{item.tugas.judul}</td><td>{item.tugas.kelas.nama}</td><td>{new Date(item.waktu).toLocaleString('id-ID')}</td><td>{item.nilai ?? 'Belum dinilai'}</td></tr>)}</tbody>
        </table>
      </>
    )
  }
  const rows = await rekap({ siswaId: u.id })
  return (
    <>
      <h2>Nilai</h2>
      <p className="sub">Rata-rata nilai kamu per mata pelajaran.</p>
      <table className="simple">
        <thead><tr><th>Mapel</th><th>Guru</th><th>Kuis</th><th>Ujian</th><th>Tugas</th><th>Rata-rata</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td>{r.mapel}</td><td>{r.guru}</td><td>{r.kuis ?? '—'}</td><td>{r.ujian ?? '—'}</td><td>{r.tugas ?? '—'}</td><td>{r.rata ?? '—'}</td></tr>)}</tbody>
      </table>
    </>
  )
}
