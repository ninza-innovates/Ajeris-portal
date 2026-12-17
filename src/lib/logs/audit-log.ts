export type AuditLogLevel = 'ERROR' | 'WARNING' | 'INFO' | 'DEBUG'

export interface AuditLogFields {
  action?: unknown
  userName?: unknown
  resource?: unknown
  timestamp?: unknown
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function parseAuditDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (typeof value !== 'string' || value.trim() === '') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Level is inferred from the action text. ERROR and WARNING are checked
 * before DEBUG so "failed debug dump" stays an error. The page used to
 * call this helper before it was initialized, which crashed as soon as a
 * level other than "all" was selected.
 */
export function auditLogLevel(action: unknown): AuditLogLevel {
  const normalized = asText(action).toLowerCase()
  if (normalized.includes('error') || normalized.includes('failed')) return 'ERROR'
  if (normalized.includes('warning') || normalized.includes('attempt')) return 'WARNING'
  if (normalized.includes('debug')) return 'DEBUG'
  return 'INFO'
}

export function auditLogMatches(
  log: AuditLogFields | null | undefined,
  query: string,
  level: string
): boolean {
  if (!log) return false

  const search = query.trim().toLowerCase()
  const haystack = [asText(log.action), asText(log.userName), asText(log.resource)]
    .join('\n')
    .toLowerCase()
  const matchesSearch = search === '' || haystack.includes(search)
  const matchesLevel = level === 'all' || auditLogLevel(log.action) === level
  return matchesSearch && matchesLevel
}

/** Share of the current log list that are errors. An empty list is 0%, not NaN. */
export function errorShareOfTotal(errorCount: number, total: number): string {
  if (!Number.isFinite(errorCount) || !Number.isFinite(total) || total <= 0 || errorCount <= 0) {
    return '0.0% of total'
  }
  const share = Math.min(errorCount, total) / total
  return `${(share * 100).toFixed(1)}% of total`
}

export function formatAuditTimestamp(
  value: unknown,
  format: (date: Date) => string = (date) => date.toLocaleString()
): string {
  const date = parseAuditDate(value)
  if (!date) return 'Unknown time'
  return format(date)
}
