'use client'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { login } from '@/lib/actions'
import type { LoginCategory } from '@/lib/login-identity'

export default function Login() {
  const [state, action, pending] = useActionState(login, null)
  const [category, setCategory] = useState<LoginCategory | ''>('')
  const identityLabel = !category ? 'Identitas login' : category === 'GURU' ? 'NIK' : category === 'SISWA' ? 'NIS' : 'Username (email)'
  const identityPlaceholder = !category ? 'Pilih kategori dahulu' : category === 'GURU' ? '16 digit NIK' : category === 'SISWA' ? 'NIS siswa' : 'nama@sekolah.sch.id'
  const categoryNote = category === 'ADMIN'
    ? 'Termasuk Admin, Super Admin, Kepsek, dan Kurikulum. Akses mengikuti role akun.'
    : category === 'GURU'
      ? 'Masuk menggunakan NIK 16 digit.'
      : category === 'SISWA'
        ? 'Masuk menggunakan NIS.'
        : 'Pilih Admin, Guru, atau Siswa.'
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-head">
          <h1>LMS Sekolah</h1>
          <p>Satu pintu masuk untuk Super Admin, admin, guru, siswa, kepsek, dan kurikulum.</p>
        </div>
        <form action={action} className="auth-body">
          <Link className="auth-back" href="/">← Kembali</Link>
          <h2>Masuk</h2>
          <p className="sub">Pilih kategori, lalu masukkan identitas dan password akun sekolahmu.</p>
          <div className="field">
            <label htmlFor="login-category">Masuk sebagai</label>
            <select id="login-category" name="category" value={category} onChange={(event) => setCategory(event.currentTarget.value as LoginCategory | '')} required>
              <option value="">Pilih kategori</option>
              <option value="ADMIN">Admin</option>
              <option value="GURU">Guru</option>
              <option value="SISWA">Siswa</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="login-identifier">{identityLabel}</label>
            <input id="login-identifier" name="identifier" type="text" autoComplete="username" placeholder={identityPlaceholder} required maxLength={254} />
          </div>
          <div className="field"><label htmlFor="login-password">Password</label><input id="login-password" name="password" type="password" autoComplete="current-password" placeholder="••••••••" required /></div>
          {state?.error && <p className="err">{state.error}</p>}
          <button className="btn-primary" disabled={pending}>{pending ? 'Memproses…' : 'Masuk'}</button>
          <p className="note">{categoryNote}</p>
        </form>
      </div>
    </div>
  )
}
