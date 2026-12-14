import type { Prisma } from '@prisma/client'

export type AssessmentQuestionInput = {
  teks: string
  opsi: string[]
  kunci: number
}

export function parseAssessmentQuestions(raw: string): AssessmentQuestionInput[] {
  if (raw.length > 200_000) throw new Error('Daftar soal terlalu besar.')
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length > 100) throw new Error('Asesmen maksimal berisi 100 soal.')

  return lines.map((line, index) => {
    const parts = line.split('|').map((part) => part.trim())
    if (parts.length < 4 || parts.some((part) => !part)) {
      throw new Error(`Format soal pada baris ${index + 1} tidak valid.`)
    }

    const teks = parts[0]
    const answer = parts[parts.length - 1].toUpperCase()
    const opsi = parts.slice(1, -1)
    const kunci = answer.length === 1 ? answer.charCodeAt(0) - 65 : -1
    if (teks.length > 5_000 || opsi.length < 2 || opsi.length > 26 ||
      opsi.some((option) => option.length > 1_000) || kunci < 0 || kunci >= opsi.length) {
      throw new Error(`Isi soal atau kunci jawaban pada baris ${index + 1} tidak valid.`)
    }
    return { teks, opsi, kunci }
  })
}

export function serializeAssessmentQuestions(questions: readonly AssessmentQuestionInput[]): string {
  return questions
    .map(({ teks, opsi, kunci }) => `${teks} | ${opsi.join(' | ')} | ${String.fromCharCode(65 + kunci)}`)
    .join('\n')
}

export function parseQuestionOptions(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value) || !value.every((option): option is string => typeof option === 'string')) {
    throw new Error('Opsi soal tersimpan dalam format yang tidak valid.')
  }
  return value
}

export function parseAttemptAnswers(value: Prisma.JsonValue | null): Record<string, number> {
  if (value === null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Jawaban percobaan tersimpan dalam format yang tidak valid.')
  }

  const answers: Record<string, number> = {}
  for (const [questionId, answer] of Object.entries(value)) {
    if (typeof answer !== 'number' || !Number.isSafeInteger(answer) || answer < 0) {
      throw new Error('Jawaban percobaan tersimpan dalam format yang tidak valid.')
    }
    answers[questionId] = answer
  }
  return answers
}
