export function parseSelectedIds(values: readonly FormDataEntryValue[], label: string, maximum = 100): number[] {
  if (values.length === 0) throw new Error(`Pilih minimal satu ${label}.`)
  if (values.length > maximum) throw new Error(`Maksimal ${maximum} ${label} dapat dipilih sekaligus.`)

  const ids = new Set<number>()
  for (const value of values) {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      throw new Error(`Pilihan ${label} tidak valid.`)
    }
    const parsed = Number(value)
    if (!Number.isSafeInteger(parsed)) throw new Error(`Pilihan ${label} tidak valid.`)
    ids.add(parsed)
  }
  return [...ids]
}
