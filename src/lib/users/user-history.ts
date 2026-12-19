/**
 * User activity and login history pages read `useUser`, which returns the
 * API envelope `{ success, data }`. Treating that envelope as the user left
 * the header blank and skipped the not-found state. Activity search also
 * called `.toLowerCase()` on missing or object fields and crashed the page.
 */

export type UserActivityCategory = 'account' | 'security' | 'study' | 'admin'

export interface UserActivityRow {
  id: string
  timestamp: string
  action: string
  category: UserActivityCategory
  details: string
  ipAddress?: string
  userAgent?: string
  performedBy?: string
}

export interface LoginHistoryRow {
  id: string
  timestamp: string
  status: 'success' | 'failed' | 'blocked'
  ipAddress: string
  location: string
  device: string
  deviceType: 'desktop' | 'mobile' | 'tablet'
  browser: string
  os: string
  sessionDuration?: string
  failureReason?: string
}

const ACTIVITY_CATEGORIES = new Set<UserActivityCategory>([
  'account',
  'security',
  'study',
  'admin',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function optionalText(value: unknown): string | undefined {
  const text = asText(value)
  return text || undefined
}

function looksLikeEnvelope(record: Record<string, unknown>): boolean {
  return 'data' in record && ('success' in record || 'error' in record || 'meta' in record)
}

/** Unwrap `{ success, data }` from `useUser`. A missing user is null. */
export function unwrapApiData<T>(payload: unknown): T | null {
  if (payload == null) return null
  if (!isRecord(payload)) return null
  if (looksLikeEnvelope(payload)) {
    const data = payload.data
    if (data == null) return null
    return data as T
  }
  return payload as T
}

export function unwrapApiList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  const data = unwrapApiData<unknown>(payload)
  if (Array.isArray(data)) return data
  if (isRecord(data) && Array.isArray(data.data)) return data.data
  return []
}

export function formatHistoryTimestamp(
  value: unknown,
  format: (date: Date) => string = (date) => date.toLocaleString()
): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? 'Unknown time' : format(value)
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? 'Unknown time' : format(date)
  }
  if (typeof value !== 'string' || value.trim() === '') return 'Unknown time'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown time' : format(date)
}

function activityCategory(value: unknown): UserActivityCategory {
  const key = asText(value).toLowerCase()
  return ACTIVITY_CATEGORIES.has(key as UserActivityCategory)
    ? (key as UserActivityCategory)
    : 'account'
}

function activityDetails(entry: Record<string, unknown>): string {
  if (typeof entry.details === 'string' && entry.details.trim()) return entry.details.trim()
  if (typeof entry.description === 'string' && entry.description.trim()) {
    return entry.description.trim()
  }
  return ''
}

export function mapUserActivityEntry(entry: unknown, index = 0): UserActivityRow {
  const source = isRecord(entry) ? entry : {}
  return {
    id: asText(source.id) || `activity-${index}`,
    timestamp: formatHistoryTimestamp(source.timestamp ?? source.createdAt ?? source.created_at),
    action: asText(source.action) || asText(source.message) || asText(source.title) || 'Activity',
    category: activityCategory(source.category),
    details: activityDetails(source),
    ipAddress: optionalText(source.ipAddress ?? source.ip_address),
    userAgent: optionalText(source.userAgent ?? source.user_agent),
    performedBy: optionalText(
      source.performedBy ?? source.performed_by ?? source.performedByName ?? source.performed_by_name
    ),
  }
}

export function userActivityMatches(
  activity: Pick<UserActivityRow, 'action' | 'details'> | null | undefined,
  query: string
): boolean {
  if (!activity) return false
  const search = query.trim().toLowerCase()
  if (search === '') return true
  const haystack = `${activity.action}\n${activity.details}`.toLowerCase()
  return haystack.includes(search)
}

function loginStatus(entry: Record<string, unknown>): LoginHistoryRow['status'] {
  if (entry.success === true) return 'success'
  if (entry.blocked === true) return 'blocked'
  const status = asText(entry.status).toLowerCase()
  if (status === 'success' || status === 'failed' || status === 'blocked') return status
  return 'failed'
}

function deviceType(value: unknown): LoginHistoryRow['deviceType'] {
  const key = asText(value).toLowerCase()
  if (key === 'mobile' || key === 'tablet' || key === 'desktop') return key
  return 'desktop'
}

export function mapLoginHistoryEntry(entry: unknown, index = 0): LoginHistoryRow {
  const source = isRecord(entry) ? entry : {}
  return {
    id: asText(source.id) || `login-${index}`,
    timestamp: formatHistoryTimestamp(source.timestamp ?? source.createdAt ?? source.created_at),
    status: loginStatus(source),
    ipAddress: asText(source.ipAddress ?? source.ip_address) || 'Unknown',
    location: asText(source.location) || 'Unknown Location',
    device: asText(source.userAgent ?? source.user_agent) || 'Unknown Device',
    deviceType: deviceType(source.deviceType ?? source.device_type),
    browser: asText(source.browser) || 'Unknown',
    os: asText(source.os) || 'Unknown',
    sessionDuration: optionalText(source.sessionDuration ?? source.session_duration),
    failureReason: optionalText(source.failureReason ?? source.failure_reason),
  }
}
