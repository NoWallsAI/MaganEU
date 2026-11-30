import { TABLE_PREFIX } from './tableName'

export const REPORT_BUCKET = 'client-reports'
export const MAX_PDF_BYTES = 15 * 1024 * 1024

export function pad2(n) {
  return String(n).padStart(2, '0')
}

export function currentMonthValue() {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

export function currentYear() {
  return new Date().getFullYear()
}

export function monthLabel(year, month1) {
  return new Date(year, month1 - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}

export function monthRange(monthValue) {
  const [y, m] = (monthValue || '').split('-').map(Number)
  if (!y || !m) return null
  const last = new Date(y, m, 0).getDate()
  return {
    from: `${y}-${pad2(m)}-01`,
    to: `${y}-${pad2(m)}-${pad2(last)}`,
    kind: 'month',
    label: monthLabel(y, m),
  }
}

export function yearRange(year) {
  const y = Number(year)
  if (!y) return null
  return {
    from: `${y}-01-01`,
    to: `${y}-12-31`,
    kind: 'year',
    label: String(y),
  }
}

export function customRange(from, to) {
  if (!from || !to || to < from) return null
  return { from, to, kind: 'custom', label: `${from} to ${to}` }
}

export function rangeToRpc(range) {
  if (!range) return { p_from: null, p_to: null }
  return {
    p_from: `${range.from}T00:00:00.000Z`,
    p_to: `${range.to}T23:59:59.999Z`,
  }
}

export function storageFolder() {
  const p = TABLE_PREFIX || ''
  if (!p) return ''
  return p.endsWith('_') ? p.slice(0, -1) : p
}

export function fileStoragePath(reportId, fileId) {
  const folder = storageFolder()
  const rest = `${reportId}/${fileId}.pdf`
  return folder ? `${folder}/${rest}` : rest
}

export function formatMoney(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return `$${Number(n).toFixed(2)}`
}

export function formatInt(n) {
  if (n == null || n === undefined) return '—'
  return String(n)
}

export function periodLabel(report) {
  if (!report) return ''
  const start = String(report.period_start || '').slice(0, 10)
  const end = String(report.period_end || '').slice(0, 10)
  if (report.period_kind === 'month') {
    const [y, m] = start.split('-')
    return monthLabel(Number(y), Number(m))
  }
  return `${start} to ${end}`
}

export function isPdfFile(file) {
  if (!file) return { ok: false, reason: 'Choose a PDF.' }
  if (file.size > MAX_PDF_BYTES) return { ok: false, reason: 'PDF must be 15 MB or smaller.' }
  const name = (file.name || '').toLowerCase()
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return { ok: true }
  return { ok: false, reason: 'PDF only.' }
}

export function yearOptions() {
  const y = currentYear()
  const years = []
  for (let i = y - 2; i <= y + 1; i += 1) years.push(i)
  return years
}
