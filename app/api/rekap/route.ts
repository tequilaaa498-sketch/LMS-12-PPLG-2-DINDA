import ExcelJS from 'exceljs'
import { getUser } from '@/lib/auth'
import { rekap } from '@/lib/rekap'

export async function GET(): Promise<Response> {
  const u = await getUser()
  if (!u || !['KEPSEK', 'KURIKULUM', 'ADMIN', 'SUPER_ADMIN'].includes(u.role)) return new Response('Forbidden', { status: 403 })
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Nilai')
  ws.columns = [
    { header: 'Siswa', key: 'siswa', width: 26 }, { header: 'Kelas', key: 'kelas', width: 14 },
    { header: 'Guru', key: 'guru', width: 22 }, { header: 'Mapel', key: 'mapel', width: 20 },
    { header: 'Kuis', key: 'kuis', width: 8 }, { header: 'Ujian', key: 'ujian', width: 8 },
    { header: 'Tugas', key: 'tugas', width: 8 }, { header: 'Rata-rata', key: 'rata', width: 11 },
  ]
  ws.addRows(await rekap())
  ws.getRow(1).font = { bold: true }
  return new Response(await wb.xlsx.writeBuffer(), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="rekap-nilai.xlsx"',
    },
  })
}
