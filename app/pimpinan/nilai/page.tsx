import { rekap } from '@/lib/rekap'

export default async function Page() {
  const rows = await rekap()
  return (
    <>
      <h2>Unduh nilai</h2>
      <p className="sub">Rekap nilai semua siswa per mata pelajaran dan guru.</p>
      <p><a className="btn" href="/api/rekap">Unduh rekap nilai (.xlsx)</a></p>
      <table className="simple">
        <thead><tr><th>Siswa</th><th>Kelas</th><th>Mapel</th><th>Guru</th><th>Kuis</th><th>Ujian</th><th>Tugas</th><th>Rata-rata</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td>{r.siswa}</td><td>{r.kelas}</td><td>{r.mapel}</td><td>{r.guru}</td><td>{r.kuis ?? '—'}</td><td>{r.ujian ?? '—'}</td><td>{r.tugas ?? '—'}</td><td>{r.rata ?? '—'}</td></tr>)}</tbody>
      </table>
    </>
  )
}
