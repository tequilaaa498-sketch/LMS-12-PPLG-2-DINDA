import type { Role } from '@prisma/client'

export type MenuItem = readonly [href: string, label: string]

const P: MenuItem[] = [
  ['/pimpinan', 'Dashboard'],
  ['/pimpinan/kelas', 'Kelas'],
  ['/pimpinan/akun', 'Daftar akun'],
  ['/pimpinan/mapel', 'Mata pelajaran'],
  ['/pimpinan/asesmen', 'Asesmen'],
  ['/pimpinan/nilai', 'Performa akademik'],
]
export const MENU: Record<Role, MenuItem[]> = {
  SUPER_ADMIN: [
    ['/admin', 'Dashboard'], ['/admin/kelas', 'Kelas & rombel'], ['/admin/akun', 'Daftar akun'], ['/admin/guru', 'Mapel & penugasan'],
    ['/guru/materi', 'Materi'], ['/guru/tugas', 'Tugas'], ['/guru/assessmen', 'Asesmen'],
    ['/siswa/tugas', 'Coba tugas'], ['/siswa/assessmen', 'Coba asesmen'], ['/siswa/nilai', 'Riwayat pribadi'],
  ],
  ADMIN: [
    ['/admin', 'Dashboard'], ['/admin/kelas', 'Kelas & rombel'], ['/admin/guru', 'Guru & penugasan'],
    ['/admin/akun/kepsek', 'Akun Kepsek'], ['/admin/akun/kurikulum', 'Akun Kurikulum'],
    ['/guru/materi', 'Materi'], ['/guru/tugas', 'Tugas'], ['/guru/assessmen', 'Asesmen'],
    ['/siswa/tugas', 'Coba tugas'], ['/siswa/assessmen', 'Coba asesmen'], ['/siswa/nilai', 'Riwayat pribadi'],
  ],
  GURU: [['/guru', 'Dashboard'], ['/guru/siswa', 'Kelas'], ['/guru/assessmen', 'Asesmen'], ['/guru/tugas', 'Tugas'], ['/guru/materi', 'Materi'], ['/guru/nilai', 'Performa akademik']],
  SISWA: [['/siswa', 'Dashboard'], ['/siswa/materi', 'Materi'], ['/siswa/assessmen', 'Asesmen'], ['/siswa/tugas', 'Tugas'], ['/siswa/nilai', 'Performa akademik']],
  KEPSEK: P, KURIKULUM: P,
}
export const LABEL: Record<Role, string> = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', GURU: 'Guru', SISWA: 'Siswa', KEPSEK: 'Kepsek', KURIKULUM: 'Kurikulum' }
