import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { kerjakan } from '@/lib/actions'
import { parseAttemptAnswers, parseQuestionOptions } from '@/lib/assessment'
import { usesPrivatePractice } from '@/lib/permissions'

type PageProps = { params: Promise<{ id: string }> }

export default async function Page({ params }: PageProps) {
  const { id } = await params
  const u = await requireRole('SISWA', 'SUPER_ADMIN', 'ADMIN')
  const a = await db.asesmen.findUnique({
    where: { id: Number(id) },
    include: {
      soal: { orderBy: { id: 'asc' }, select: { id: true, teks: true, opsi: true } },
      percobaan: { where: { siswaId: u.id, praktik: usesPrivatePractice(u.role) } },
    },
  })
  if (!a || (u.role === 'SISWA' && a.kelasId !== u.kelasId)) notFound()
  const attempt = a.percobaan[0]
  if (attempt) {
    const answers = parseAttemptAnswers(attempt.jawaban)
    return (
      <>
        <h2>{a.judul}</h2>
        <p className="sub">Percobaan pribadi · nilai {attempt.nilai}. Kunci jawaban tidak ditampilkan.</p>
        {a.soal.map((question, index) => {
          const selected = answers[String(question.id)]
          const options = parseQuestionOptions(question.opsi)
          return (
            <div className="qbox" key={question.id}>
              <p style={{ fontWeight: 600, margin: '0 0 6px' }}>{index + 1}. {question.teks}</p>
              <p>Jawaban kamu: {Number.isSafeInteger(selected) && options[selected] !== undefined ? `${String.fromCharCode(65 + selected)}. ${options[selected]}` : 'Tidak dijawab'}</p>
            </div>
          )
        })}
      </>
    )
  }
  return (
    <>
      <h2>{a.judul}</h2>
      <p className="sub">{a.soal.length} soal — pilihan ganda. Jawaban dikirim sekali dan dinilai otomatis.{u.role !== 'SISWA' ? ` Percobaan ini memakai identitas ${u.role === 'ADMIN' ? 'Admin' : 'Super Admin'}.` : ''}</p>
      <form action={kerjakan.bind(null, a.id)}>
        {a.soal.map((q, i) => (
          <div className="qbox" key={q.id}>
            <p style={{ fontWeight: 600, margin: '0 0 6px' }}>{i + 1}. {q.teks}</p>
            {parseQuestionOptions(q.opsi).map((option, index) => <label key={index}><input type="radio" name={`q${q.id}`} value={index} />{String.fromCharCode(65 + index)}. {option}</label>)}
          </div>
        ))}
        <button className="btn">Kirim jawaban</button>
      </form>
    </>
  )
}
