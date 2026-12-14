import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { db } from '@/lib/db'
import { tambahUser } from '@/lib/actions'
import { Hapus } from '@/components/Ui'

export default async function Page() {
  await requireRole('SUPER_ADMIN')
  const users = await db.user.findMany({
    select: { id: true, nama: true, email: true, role: true, kelas: { select: { nama: true } } },
    orderBy: [{ role: 'asc' }, { nama: 'asc' }],
  })
  return (
    <>
      <h2>Akun & role</h2>
      <p className="sub">Hanya Super Admin yang dapat mengubah role atau membuat akun Admin/Super Admin. Akun Super Admin terakhir tidak dapat diturunkan atau dihapus.</p>
      <form action={async (formData: FormData) => {
        'use server'
        const role = formData.get('role')
        if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') throw new Error('Role akun tidak valid.')
        await tambahUser(role, formData)
      }} className="form">
        <input name="nama" placeholder="Nama akun" required maxLength={180} />
        <input name="email" type="email" placeholder="Username (email)" required maxLength={254} />
        <input name="password" type="password" placeholder="Password (minimal 12 karakter)" required minLength={12} />
        <select name="role" required defaultValue="ADMIN">
          <option value="ADMIN">Admin</option>
          <option value="SUPER_ADMIN">Super Admin</option>
        </select>
        <button className="btn">+ Buat akun</button>
      </form>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Nama</th><th>Username</th><th>Role</th><th>Kelas</th><th></th><th></th></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id}>
              <td>{user.nama}</td><td>{user.email}</td><td>{user.role}</td><td>{user.kelas?.nama || '—'}</td>
              <td><Link className="pill done" href={`/admin/user/${user.id}`}>Edit akun & role</Link></td>
              <td><Hapus model="user" id={user.id} impact="Riwayat akademik yang masih terhubung akan menghalangi penghapusan akun." /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
