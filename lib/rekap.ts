import { db } from './db'

export type RekapFilter = {
  guruId?: number
  kelasId?: number
  siswaId?: number
  kelasIds?: number[]
  mapelIds?: number[]
}

export type RekapRow = {
  siswa: string
  kelas: string
  guru: string
  mapel: string
  kuis: number | null
  ujian: number | null
  tugas: number | null
  rata: number | null
}

type ContentMeta = {
  guru: { id: number; nama: string; mapel: string | null }
  mapelId: number | null
  mapel: { nama: string } | null
}

type SubjectScores = {
  teacher: ContentMeta['guru']
  mapel: string
  kuis: number[]
  ujian: number[]
  tugas: number[]
}

const avg = (values: readonly number[]) => (values.length
  ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
  : null)

export async function rekap({ guruId, kelasId, siswaId, kelasIds, mapelIds }: RekapFilter = {}): Promise<RekapRow[]> {
  if ((kelasIds && !kelasIds.length) || (mapelIds && !mapelIds.length)) return []
  if (kelasId && kelasIds && !kelasIds.includes(kelasId)) return []

  const classFilter = kelasId
    ? { kelasId }
    : kelasIds
      ? { kelasId: { in: kelasIds } }
      : {}
  const assessmentFilter = {
    ...(guruId && { guruId }),
    ...(mapelIds && { mapelId: { in: mapelIds } }),
  }
  const taskFilter = { ...assessmentFilter }
  const students = await db.user.findMany({
    where: { role: 'SISWA', ...classFilter, ...(siswaId && { id: siswaId }) },
    include: {
      kelas: true,
      percobaan: {
        where: { praktik: false, asesmen: { is: assessmentFilter } },
        include: { asesmen: { include: { guru: true, mapel: true } } },
      },
      pengumpulan: {
        where: { praktik: false, nilai: { not: null }, tugas: { is: taskFilter } },
        include: { tugas: { include: { guru: true, mapel: true } } },
      },
    },
    orderBy: { nama: 'asc' },
  })

  const rows: RekapRow[] = []
  for (const student of students) {
    const subjects = new Map<string, SubjectScores>()
    const bucket = (content: ContentMeta): SubjectScores => {
      const teacher = content.guru
      const mapel = content.mapel?.nama || teacher.mapel || '-'
      const key = `${teacher.id}:${content.mapelId ?? mapel}`
      let scores = subjects.get(key)
      if (!scores) {
        scores = { teacher, mapel, kuis: [], ujian: [], tugas: [] }
        subjects.set(key, scores)
      }
      return scores
    }

    for (const attempt of student.percobaan) {
      const result = bucket(attempt.asesmen)
      result[attempt.asesmen.tipe === 'KUIS' ? 'kuis' : 'ujian'].push(attempt.nilai)
    }
    for (const submission of student.pengumpulan) {
      if (submission.nilai != null) bucket(submission.tugas).tugas.push(submission.nilai)
    }

    for (const { teacher, mapel, kuis, ujian, tugas } of subjects.values()) {
      rows.push({
        siswa: student.nama,
        kelas: student.kelas?.nama || '-',
        guru: teacher.nama,
        mapel,
        kuis: avg(kuis),
        ujian: avg(ujian),
        tugas: avg(tugas),
        rata: avg([avg(kuis), avg(ujian), avg(tugas)].filter((value) => value != null)),
      })
    }
  }
  return rows
}
