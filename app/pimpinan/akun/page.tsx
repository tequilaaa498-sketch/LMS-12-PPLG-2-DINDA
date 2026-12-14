import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'

export default async function Page() {
  await requireRole('KEPSEK', 'KURIKULUM')
  const accounts = await db.user.findMany({
    where: { role: { in: ['SISWA', 'GURU'] } },
    select: { id: true, nama: true, email: true, nik: true, nis: true, role: true, mapel: true, kelas: { select: { nama: true } } },
    orderBy: [{ role: 'asc' }, { nama: 'asc' }],
  })

  return (
    <>
      <h2>Daftar akun</h2>
      <p className="sub">Daftar Siswa dan Guru untuk keperluan pemantauan. Informasi akun bersifat read-only.</p>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Nama</th><th>Role</th><th>NIS/NIK</th><th>Kelas</th><th>Mapel</th></tr></thead>
          <tbody>{accounts.map((account) => (
            <tr key={account.id}>
              <td>{account.nama}</td>
              <td>{account.role}</td>
              <td>{account.role === 'SISWA' ? account.nis || '—' : account.nik || '—'}</td>
              <td>{account.kelas?.nama || '—'}</td>
              <td>{account.role === 'GURU' ? account.mapel || '—' : '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
