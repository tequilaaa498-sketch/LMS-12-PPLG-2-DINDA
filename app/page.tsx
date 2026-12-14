import Link from 'next/link'

const roles = [
  ['SA', 'Super Admin', 'Kelola sekolah dan akses pembelajaran lintas kelas.'],
  ['AD', 'Admin', 'Atur akun, kelas, dan operasional sekolah.'],
  ['KP', 'Kepsek', 'Pantau aktivitas dan perkembangan sekolah.'],
  ['KU', 'Kurikulum', 'Pantau struktur akademik dan pembelajaran.'],
  ['GU', 'Guru', 'Bagikan materi, tugas, asesmen, dan umpan balik.'],
  ['SW', 'Siswa', 'Akses pembelajaran dan pantau pekerjaan sendiri.'],
]

const features = [
  ['01', 'Materi terpusat', 'Temukan materi pelajaran dan lampiran yang dibagikan untuk kelas.'],
  ['02', 'Tugas terarah', 'Lihat instruksi, tenggat, dan status pengumpulan tugas.'],
  ['03', 'Asesmen daring', 'Kerjakan kuis dan ujian melalui alur yang sesuai dengan peran.'],
]

export default function HomePage() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link className="landing-brand" href="/" aria-label="LMS Sekolah, beranda">
          <span className="landing-brand-mark" aria-hidden="true">L</span>
          <span>LMS <em>Sekolah</em></span>
        </Link>
        <nav className="landing-nav" aria-label="Navigasi utama">
          <a href="#fitur">Fitur</a>
          <a href="#peran">Untuk siapa</a>
        </nav>
        <Link className="landing-login" href="/login">Masuk <span aria-hidden="true">→</span></Link>
      </header>

      <main>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow"><span aria-hidden="true">✦</span> Belajar, terhubung, bertumbuh</p>
            <h1 id="landing-title">Satu ruang untuk <em>setiap langkah</em> belajar.</h1>
            <p className="landing-lead">
              Materi, tugas, asesmen, dan perkembangan belajar tersusun rapi dalam satu ruang
              untuk seluruh warga sekolah.
            </p>
            <div className="landing-actions">
              <Link className="landing-primary" href="/login">Masuk ke LMS <span aria-hidden="true">→</span></Link>
              <a className="landing-secondary" href="#fitur">Jelajahi fitur</a>
            </div>
            <p className="landing-note">Masuk menggunakan akun sekolah yang sudah diberikan.</p>
          </div>
          <div className="landing-hero-art" aria-label="Ilustrasi ruang belajar" role="img">
            <div className="landing-art-sun" />
            <div className="landing-art-card landing-art-card-top">
              <span className="landing-art-icon">✎</span>
              <span><strong>Belajar hari ini</strong><small>Materi dan tugas kelasmu</small></span>
              <span className="landing-art-check" aria-hidden="true">✓</span>
            </div>
            <div className="landing-art-book">
              <span className="landing-book-spine" />
              <span className="landing-book-line landing-book-line-long" />
              <span className="landing-book-line" />
              <span className="landing-book-line landing-book-line-short" />
              <span className="landing-book-flower" aria-hidden="true">✿</span>
            </div>
            <div className="landing-art-card landing-art-card-bottom">
              <span className="landing-art-star" aria-hidden="true">✦</span>
              <span><strong>Ruang tumbuh bersama</strong><small>Terhubung lewat pembelajaran</small></span>
            </div>
            <span className="landing-art-dot landing-art-dot-one" />
            <span className="landing-art-dot landing-art-dot-two" />
          </div>
        </section>

        <section className="landing-features" id="fitur" aria-labelledby="features-title">
          <div className="landing-section-heading">
            <p className="landing-eyebrow">Semua lebih terarah</p>
            <h2 id="features-title">Yang dibutuhkan untuk belajar, <em>ada di sini.</em></h2>
          </div>
          <div className="landing-feature-grid">
            {features.map(([number, title, description]) => (
              <article className="landing-feature-card" key={number}>
                <span className="landing-feature-number">{number}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-roles" id="peran" aria-labelledby="roles-title">
          <div className="landing-section-heading">
            <p className="landing-eyebrow">Bersama dalam satu ekosistem</p>
            <h2 id="roles-title">Dirancang untuk seluruh <em>warga sekolah.</em></h2>
          </div>
          <div className="landing-role-grid">
            {roles.map(([initials, title, description]) => (
              <article className="landing-role-card" key={title}>
                <span className="landing-role-avatar" aria-hidden="true">{initials}</span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-cta" aria-labelledby="cta-title">
          <div>
            <p className="landing-eyebrow">Siap melanjutkan?</p>
            <h2 id="cta-title">Perjalanan belajarmu dimulai di sini.</h2>
          </div>
          <Link className="landing-primary landing-cta-button" href="/login">Masuk ke LMS <span aria-hidden="true">→</span></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="landing-brand" href="/">
          <span className="landing-brand-mark" aria-hidden="true">L</span>
          <span>LMS <em>Sekolah</em></span>
        </Link>
        <p>Ruang belajar bersama.</p>
        <small>© {new Date().getFullYear()} LMS Sekolah</small>
      </footer>
    </div>
  )
}
