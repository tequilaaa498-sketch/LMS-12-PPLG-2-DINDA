import Link from 'next/link'
import { db } from '@/lib/db'
import { tambahJurusan, tambahKelas, tambahKelasMassal, tambahRombel, tambahTingkat, tambahUser, renameMaster, hapusMaster } from '@/lib/actions'
import { Hapus } from '@/components/Ui'
import ConfirmDelete from '@/components/ConfirmDelete'

type PageProps = {
  searchParams: Promise<{
    jurusanId?: string | string[]
    tingkatId?: string | string[]
    rombelId?: string | string[]
    q?: string | string[]
  }>
}

export default async function Page({ searchParams }: PageProps) {
  const filters = await searchParams
  const parseFilter = (value: string | string[] | undefined): number | undefined => {
    if (typeof value !== 'string') return undefined
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined
  }
  const jurusanId = parseFilter(filters.jurusanId)
  const tingkatId = parseFilter(filters.tingkatId)
  const rombelId = parseFilter(filters.rombelId)
  const query = typeof filters.q === 'string' ? filters.q.trim().slice(0, 80) : ''
  const rombelFilter = {
    ...(tingkatId && { tingkatId }),
    ...(jurusanId && { tingkat: { is: { jurusanId } } }),
  }
  const classFilter = {
    ...(rombelId && { rombelId }),
    ...(Object.keys(rombelFilter).length && { rombel: { is: rombelFilter } }),
    ...(query && {
      OR: [
        { nama: { contains: query } },
        { jurusan: { contains: query } },
        { rombel: { is: { nama: { contains: query } } } },
        { rombel: { is: { tingkat: { is: { nama: { contains: query } } } } } },
        { rombel: { is: { tingkat: { is: { jurusan: { is: { nama: { contains: query } } } } } } } },
      ],
    }),
  }
  const [kelas, guru, siswa, jurusan, tingkat, rombel] = await Promise.all([
    db.kelas.findMany({
      where: classFilter,
      include: {
        wali: true,
        rombel: { include: { tingkat: { include: { jurusan: true } } } },
        _count: { select: { siswa: true, materi: true, asesmen: true, tugas: true, penugasan: true } },
      },
      orderBy: { nama: 'asc' },
    }),
    db.user.findMany({ where: { role: 'GURU' }, orderBy: { nama: 'asc' } }),
    db.user.findMany({ where: { role: 'SISWA' }, include: { kelas: true }, orderBy: { nama: 'asc' } }),
    db.jurusan.findMany({ orderBy: { nama: 'asc' } }),
    db.tingkat.findMany({ include: { jurusan: true }, orderBy: [{ jurusan: { nama: 'asc' } }, { nama: 'asc' }] }),
    db.rombel.findMany({ include: { tingkat: { include: { jurusan: true } }, kelas: true }, orderBy: [{ tingkat: { jurusan: { nama: 'asc' } } }, { tingkat: { nama: 'asc' } }, { nama: 'asc' }] }),
  ])
  return (
    <>
      <h2>Kelas & siswa</h2>
      <p className="sub">Data kelas dan siswa yang terdaftar.</p>

      <h3 className="sec">Struktur sekolah</h3>
      <p className="sub">Jurusan → tingkat → rombel → kelas. Data lama tetap dipertahankan dan tidak dipetakan otomatis.</p>
      <div className="tile-grid">
        <form action={tambahJurusan} className="card">
          <strong>Tambah jurusan</strong>
          <input name="nama" placeholder="Contoh: PPLG" required maxLength={80} />
          <button className="btn">Simpan jurusan</button>
        </form>
        <form action={tambahTingkat} className="card">
          <strong>Tambah tingkat</strong>
          <select name="jurusanId" required><option value="">Pilih jurusan</option>{jurusan.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select>
          <input name="nama" placeholder="Contoh: XII" required maxLength={40} />
          <button className="btn">Simpan tingkat</button>
        </form>
        <form action={tambahRombel} className="card">
          <strong>Tambah rombel</strong>
          <select name="tingkatId" required><option value="">Pilih jurusan & tingkat</option>{tingkat.map((item) => <option key={item.id} value={item.id}>{item.jurusan.nama} · {item.nama}</option>)}</select>
          <input name="nama" placeholder="Contoh: 2" required maxLength={40} />
          <button className="btn">Simpan rombel</button>
        </form>
      </div>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Jurusan</th><th>Tingkat</th><th>Rombel</th><th>Aksi</th></tr></thead>
          <tbody>
            {jurusan.map((item) => <tr key={`j-${item.id}`}><td><form action={renameMaster.bind(null, 'jurusan', item.id)} className="inline"><input name="nama" defaultValue={item.nama} maxLength={80} required /><button className="pill">Simpan</button></form></td><td>—</td><td>—</td><td><ConfirmDelete action={hapusMaster.bind(null, 'jurusan', item.id)} message={`Hapus jurusan ${item.nama}? Tingkat yang menggunakannya akan menghalangi tindakan ini.`} /></td></tr>)}
            {tingkat.map((item) => <tr key={`t-${item.id}`}><td>{item.jurusan.nama}</td><td><form action={renameMaster.bind(null, 'tingkat', item.id)} className="inline"><input name="nama" defaultValue={item.nama} maxLength={40} required /><button className="pill">Simpan</button></form></td><td>—</td><td><ConfirmDelete action={hapusMaster.bind(null, 'tingkat', item.id)} message={`Hapus tingkat ${item.nama}? Rombel yang menggunakannya akan menghalangi tindakan ini.`} /></td></tr>)}
            {rombel.map((item) => <tr key={`r-${item.id}`}><td>{item.tingkat.jurusan.nama}</td><td>{item.tingkat.nama}</td><td><form action={renameMaster.bind(null, 'rombel', item.id)} className="inline"><input name="nama" defaultValue={item.nama} maxLength={40} required /><button className="pill">Simpan</button></form></td><td><ConfirmDelete action={hapusMaster.bind(null, 'rombel', item.id)} message={`Hapus rombel ${item.tingkat.nama} ${item.tingkat.jurusan.nama} ${item.nama}? Kelas yang menggunakannya akan menghalangi tindakan ini.`} /></td></tr>)}
          </tbody>
        </table>
      </div>

      <h3 className="sec">Buat kelas dari rombel</h3>
      <form action={tambahKelas} className="form">
        <select name="rombelId" required><option value="">Pilih jurusan, tingkat, dan rombel</option>{tingkat.map((item) => {
          const options = rombel.filter((group) => group.tingkatId === item.id)
          return options.length ? (
            <optgroup key={item.id} label={`${item.jurusan.nama} · ${item.nama}`}>
              {options.map((group) => <option key={group.id} value={group.id}>{group.nama}{group.kelas ? ' · kelas sudah dibuat' : ''}</option>)}
            </optgroup>
          ) : null
        })}</select>
        <input name="deskripsi" placeholder="Deskripsi (opsional)" />
        <select name="waliId"><option value="">Wali kelas (opsional)</option>{guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}</select>
        <button className="btn">+ Tambah kelas</button>
      </form>
      <p className="sub">Nama kelas mengikuti relasi tingkat, jurusan, dan rombel; kelas dari rombel yang sama tidak digandakan.</p>
      <form action={tambahKelasMassal} className="form col">
        <label htmlFor="mass-rombel">Buat beberapa kelas sekaligus</label>
        <select id="mass-rombel" name="rombelIds" multiple required size={Math.min(Math.max(rombel.length, 3), 8)}>
          {tingkat.map((item) => {
            const options = rombel.filter((group) => group.tingkatId === item.id)
            return options.length ? (
              <optgroup key={item.id} label={`${item.jurusan.nama} · ${item.nama}`}>
                {options.map((group) => <option key={group.id} value={group.id}>{group.nama}{group.kelas ? ' · kelas sudah dibuat' : ''}</option>)}
              </optgroup>
            ) : null
          })}
        </select>
        <small>Pilih hingga 100 rombel. Menjalankan ulang pilihan yang sama tidak membuat kelas duplikat.</small>
        <button className="btn">Buat kelas terpilih</button>
      </form>
      <h3 className="sec">Kelas sekolah</h3>
      <form className="form" method="get">
        <select name="jurusanId" defaultValue={jurusanId || ''}><option value="">Semua jurusan</option>{jurusan.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select>
        <select name="tingkatId" defaultValue={tingkatId || ''}><option value="">Semua tingkat</option>{tingkat.map((item) => <option key={item.id} value={item.id}>{item.jurusan.nama} · {item.nama}</option>)}</select>
        <select name="rombelId" defaultValue={rombelId || ''}><option value="">Semua rombel</option>{rombel.map((item) => <option key={item.id} value={item.id}>{item.tingkat.nama} {item.tingkat.jurusan.nama} {item.nama}</option>)}</select>
        <input name="q" defaultValue={query} placeholder="Cari nama kelas/jurusan" maxLength={80} />
        <button className="btn">Filter kelas</button>
      </form>
      <div className="overflow"><table className="simple">
        <thead><tr><th>Kelas</th><th>Jurusan</th><th>Wali kelas</th><th>Siswa</th><th>Konten pembelajaran</th><th></th><th></th></tr></thead>
        <tbody>{kelas.map((k) => (
          <tr key={k.id}><td>{k.rombel ? `${k.rombel.tingkat.nama} ${k.rombel.tingkat.jurusan.nama} ${k.rombel.nama}` : k.nama}</td><td>{k.rombel?.tingkat.jurusan.nama || k.jurusan}</td><td>{k.wali?.nama || '—'}</td><td>{k._count.siswa}</td><td>{k._count.materi} materi · {k._count.tugas} tugas · {k._count.asesmen} asesmen · {k._count.penugasan} penugasan</td><td><Link className="pill done" href={`/admin/kelas/${k.id}`}>Detail</Link></td><td><Hapus model="kelas" id={k.id} impact={`${k._count.siswa} siswa akan dilepas dan ${k._count.penugasan} penugasan kelas dilepas. Kelas dengan materi, tugas, asesmen, atau riwayat belajar tidak bisa dihapus.`} /></td></tr>
        ))}</tbody>
      </table></div>

      <h3 className="sec">Tambah siswa</h3>
      <form action={tambahUser.bind(null, 'SISWA')} className="form">
        <input name="nama" placeholder="Nama siswa" required />
        <input name="nis" placeholder="NIS siswa" required maxLength={64} />
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" minLength={12} placeholder="Password (minimal 12 karakter)" required />
        <select name="kelasId" required><option value="">Pilih kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        <button className="btn">+ Tambah siswa</button>
      </form>
      <div className="overflow"><table className="simple">
        <thead><tr><th>Nama</th><th>NIS</th><th>Email</th><th>Kelas</th><th></th><th></th></tr></thead>
        <tbody>{siswa.map((s) => (
          <tr key={s.id}><td>{s.nama}</td><td>{s.nis || '—'}</td><td>{s.email}</td><td>{s.kelas?.nama || '—'}</td><td><Link className="pill done" href={`/admin/user/${s.id}`}>Edit</Link></td><td><Hapus model="user" id={s.id} /></td></tr>
        ))}</tbody>
      </table></div>
    </>
  )
}
