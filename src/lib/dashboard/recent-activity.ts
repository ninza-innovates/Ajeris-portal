import { formatDistance, isValid } from 'date-fns'

/**
 * Dashboard activity rows follow ActivityItem (`action`, `description`,
 * `timestamp`). Some payloads also use `message` / `title` / `time` / `details`.
 * Reading only the alternate names leaves the headline blank, and rendering
 * an object `details` or an unparseable timestamp crashes the page.
 */
export function activityHeadline(activity: Record<string, unknown> | null | undefined): string {
  for (const value of [activity?.action, activity?.message, activity?.title]) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return 'Activity'
}

export function activityDetail(activity: Record<string, unknown> | null | undefined): string {
  if (typeof activity?.description === 'string' && activity.description.trim()) {
    return activity.description.trim()
  }
  if (typeof activity?.details === 'string' && activity.details.trim()) {
    return activity.details.trim()
  }
  return ''
}

export function activityWhen(
  activity: Record<string, unknown> | null | undefined,
  now: Date = new Date()
): string {
  const parsed = parseActivityDate(activity?.timestamp)
  if (parsed) return formatDistance(parsed, now, { addSuffix: true })

  if (typeof activity?.time === 'string' && activity.time.trim()) return activity.time.trim()
  return 'Recently'
}

function parseActivityDate(value: unknown): Date | null {
  if (value instanceof Date) return isValid(value) ? value : null
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value)
    return isValid(date) ? date : null
  }
  if (typeof value !== 'string' || value.trim() === '') return null
  const date = new Date(value)
  return isValid(date) ? date : null
}
