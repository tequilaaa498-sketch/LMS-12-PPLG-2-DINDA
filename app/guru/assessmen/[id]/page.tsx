import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { parseQuestionOptions } from '@/lib/assessment'

type PageProps = { params: Promise<{ id: string }> }

export default async function Page({ params }: PageProps) {
  const { id } = await params
  const user = await requireRole('GURU', 'ADMIN', 'SUPER_ADMIN')
  const assessment = await db.asesmen.findUnique({
    where: { id: Number(id) },
    include: {
      guru: true,
      kelas: true,
      mapel: true,
      soal: { orderBy: { id: 'asc' } },
      percobaan: {
        where: { praktik: false, siswa: { is: { role: 'SISWA' } } },
        include: { siswa: true },
        orderBy: { id: 'desc' },
      },
    },
  })
  if (!assessment || (user.role === 'GURU' && assessment.guruId !== user.id)) notFound()
  if (user.role === 'GURU' && (assessment.mapelId === null || !(await db.penugasan.findFirst({
    where: { guruId: user.id, kelasId: assessment.kelasId, mapelId: assessment.mapelId },
    select: { id: true },
  })))) notFound()

  return (
    <>
      <h2>{assessment.judul}</h2>
      <p className="sub">Mode pengelolaan · {assessment.tipe} · {assessment.kelas.nama} · {assessment.mapel?.nama || 'Mapel belum dicatat'} · dibuat {assessment.guru.nama}</p>
      <h3 className="sec">Soal dan kunci (khusus mode pengelolaan)</h3>
      {assessment.soal.map((question, index) => (
        <div className="qbox" key={question.id}>
          <p style={{ fontWeight: 600, margin: '0 0 6px' }}>{index + 1}. {question.teks}</p>
          {parseQuestionOptions(question.opsi).map((option, optionIndex) => (
            <p key={optionIndex} style={{ margin: '6px 0' }}>
              {String.fromCharCode(65 + optionIndex)}. {option}{optionIndex === question.kunci ? ' · Kunci' : ''}
            </p>
          ))}
        </div>
      ))}
      <h3 className="sec">Riwayat percobaan</h3>
      <div className="overflow">
        <table className="simple">
          <thead><tr><th>Akun</th><th>Role</th><th>Nilai</th></tr></thead>
          <tbody>{assessment.percobaan.map((attempt) => (
            <tr key={attempt.id}><td>{attempt.siswa.nama}</td><td>{attempt.siswa.role}</td><td>{attempt.nilai}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
