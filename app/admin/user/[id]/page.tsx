import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { editUser, ubahRole } from '@/lib/actions'

type PageProps = { params: Promise<{ id: string }> }

export default async function Page({ params }: PageProps) {
  const { id } = await params
  const viewer = await requireRole('ADMIN', 'SUPER_ADMIN')
  const u = await db.user.findUnique({ where: { id: Number(id) } })
  if (!u || (u.role === 'SUPER_ADMIN' && viewer.role !== 'SUPER_ADMIN') || (u.role === 'ADMIN' && viewer.role !== 'SUPER_ADMIN')) notFound()
  const kelas = u.role === 'SISWA' ? await db.kelas.findMany({ orderBy: { nama: 'asc' } }) : []
  return (
    <>
      <h2>Edit akun</h2>
      <p className="sub">{u.role} — kosongkan password jika tidak ingin mengubahnya.</p>
      <form action={editUser.bind(null, u.id)} className="form col">
        <input name="nama" defaultValue={u.nama} required />
        <input name="email" type="email" defaultValue={u.email} required />
        <input name="nik" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} defaultValue={u.nik ?? ''} placeholder="NIK Guru (16 digit)" required={u.role === 'GURU'} />
        <input name="nis" maxLength={64} defaultValue={u.nis ?? ''} placeholder="NIS Siswa" required={u.role === 'SISWA'} />
        {u.role === 'GURU' && <input name="mapel" defaultValue={u.mapel ?? ''} placeholder="Mata pelajaran" />}
        {u.role === 'SISWA' && <select name="kelasId" defaultValue={u.kelasId ?? ''}><option value="">Tanpa kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>}
        <input name="password" type="password" minLength={12} placeholder="Password baru (opsional, minimal 12 karakter)" />
        <button className="btn">Simpan</button>
      </form>
      {viewer.role === 'SUPER_ADMIN' && (
        <form action={ubahRole.bind(null, u.id)} className="form">
          <label htmlFor="role">Ubah role akun</label>
          <select id="role" name="role" defaultValue={u.role}>
            {['SUPER_ADMIN', 'ADMIN', 'GURU', 'SISWA', 'KEPSEK', 'KURIKULUM'].map((role) => <option key={role} value={role}>{role}</option>)}
          </select>
          <button className="btn">Simpan role</button>
        </form>
      )}
    </>
  )
}
