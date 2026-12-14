import { notFound } from 'next/navigation'
import Link from 'next/link'
import { db } from '@/lib/db'
import { tambahUser } from '@/lib/actions'
import { Hapus } from '@/components/Ui'

type PageProps = { params: Promise<{ role: string }> }
type AccountRole = 'KEPSEK' | 'KURIKULUM'

const accountRoles: Readonly<Record<string, AccountRole>> = {
  kepsek: 'KEPSEK',
  kurikulum: 'KURIKULUM',
}

export default async function Page({ params }: PageProps) {
  const { role: r } = await params
  const role = accountRoles[r]
  if (!role) notFound()
  const akun = await db.user.findMany({ where: { role }, orderBy: { nama: 'asc' } })
  return (
    <>
      <h2>Akun {r}</h2>
      <p className="sub">Kelola akun {r}. Password awal wajib diisi dan minimal 12 karakter.</p>
      <form action={tambahUser.bind(null, role)} className="form">
        <input name="nama" placeholder="Nama" required />
        <input name="email" type="email" placeholder="Username (email)" required />
        <input name="password" type="password" minLength={12} placeholder="Password (minimal 12 karakter)" required />
        <button className="btn">+ Tambah akun</button>
      </form>
      <div className="overflow"><table className="simple">
        <thead><tr><th>Nama</th><th>Username</th><th></th><th></th></tr></thead>
        <tbody>{akun.map((a) => <tr key={a.id}><td>{a.nama}</td><td>{a.email}</td><td><Link className="pill done" href={`/admin/user/${a.id}`}>Edit</Link></td><td><Hapus model="user" id={a.id} /></td></tr>)}</tbody>
      </table></div>
    </>
  )
}
