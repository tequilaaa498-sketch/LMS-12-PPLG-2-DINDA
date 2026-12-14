# LMS Sekolah

LMS sekolah berbasis Next.js App Router, Prisma, dan MySQL/MariaDB.

## Menjalankan secara lokal

1. Jalankan MySQL/MariaDB lokal melalui Laragon. Buat database `Coquette` jika belum ada; langkah ini tidak menghapus database lain.
2. Pertahankan `.env` lokal yang sudah ada. Jika belum ada, salin `.env.example` menjadi `.env`.
3. Pastikan `.env` berisi `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, dan `DB_NAME`. URL Prisma dibuat otomatis dari nilai tersebut.
4. Jalankan `npm install`.
5. Terapkan migration dengan `npm run db:migrate`. Perintah ini memakai `prisma migrate deploy`; tidak mereset database.
6. Jalankan `npm run db:bootstrap-accounts`. Jika belum ada, command ini membuat `AUTH_SECRET` privat di `.env`, lalu membuat akun awal Super Admin, Admin, Kepsek, dan Kurikulum dengan password acak.
7. Simpan kredensial yang ditampilkan sekali di terminal. Command membatalkan seluruh proses jika akun pengelola atau username awal sudah digunakan; command ini tidak mereset akun.
8. Jalankan atau restart `npm run dev`, lalu buka <http://localhost:3000>.

`npm run db:seed` hanya untuk database lokal pengembangan. Set `SEED_PASSWORD` ke password minimal 12 karakter sebelum menjalankannya; seed ditolak saat `NODE_ENV=production`.
Bootstrap accounts tidak memakai username/password bawaan. Password acak hanya ditampilkan saat command berhasil dan tidak dapat dilihat kembali karena disimpan dalam bentuk hash. Command lama `npm run db:bootstrap-super-admin` tetap tersedia untuk membuat satu Super Admin secara interaktif.

## Identitas login

| Role | Identitas login |
| --- | --- |
| Super Admin, Admin, Kepsek, Kurikulum | Username berupa alamat email akun. |
| Guru | NIK 16 digit. |
| Siswa | NIS. |

Di halaman login, kategori Admin mencakup Super Admin, Admin, Kepsek, dan Kurikulum. Akses tetap mengikuti role asli akun; kategori login tidak menambah hak akses.

## Role dan batas akses

| Role | Cakupan utama |
| --- | --- |
| Super Admin | Pengelolaan sekolah dan seluruh konten; percobaan tugas/asesmen disimpan atas akun sendiri dan tidak dihitung sebagai nilai siswa. |
| Admin | Operasional sekolah, akun non-Super-Admin, kelas, penugasan, serta pengelolaan konten. |
| Kepsek | Pantau aktivitas dan laporan nilai (read-only). |
| Kurikulum | Pantau aktivitas dan laporan nilai (read-only). |
| Guru | Kelas/mapel sesuai penugasan, konten yang dibuat, submission, dan penilaian tugas yang dikelola. |
| Siswa | Konten untuk kelasnya, submission, asesmen, dan nilai milik sendiri. |

Master jurusan, tingkat, rombel, kelas, mapel, dan penugasan menggunakan relasi database. Kelas lama yang belum memiliki relasi rombel dibiarkan tanpa pemetaan otomatis.

## Migration dan data

- Migration awal dibuat dari schema proyek karena database `Coquette` belum tersedia saat pemeriksaan lokal. Migration berikutnya menambahkan NIK dan NIS sebagai identitas login.
- Migration menggunakan `onDelete: Restrict` untuk mempertahankan histori konten, jawaban, dan nilai. Kelas/master yang masih dipakai tidak dapat dihapus.
- Jangan memakai `prisma db push`, reset, atau menjalankan migration ini pada production tanpa tinjauan, backup, dan rencana deployment tersendiri.
- Migration awal ini hanya untuk database kosong. Jika database existing sudah berisi tabel/data dan belum punya migration history, jangan jalankan migration awal ini seolah-olah kosong. Introspeksi/baseline schema existing, rekonsiliasi delta sebagai migration incremental, lalu validasi pada salinan database; jangan menebak pemetaan kelas lama.
- Untuk deployment, siapkan backup terverifikasi, uji migration pada salinan database dengan versi MySQL/MariaDB yang sama, tinjau SQL migration, lalu jalankan `prisma migrate deploy` melalui pipeline/maintenance window. Jangan menjalankan seed pengembangan di production.

## Validasi

Source aplikasi memakai TypeScript/TSX. Jalankan `npm run typecheck`, `npm run lint`, `npm test`, dan `npm run build` untuk memeriksa tipe, lint, tes kebijakan, dan build.
