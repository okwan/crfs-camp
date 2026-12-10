/** One CSV cell. Quotes when needed, and defuses text a spreadsheet would run as a formula. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** A whole CSV file, with a byte-order mark so Excel reads Chinese names correctly. */
export const toCsv = (rows: (string | number | null | undefined)[][]) =>
  '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
