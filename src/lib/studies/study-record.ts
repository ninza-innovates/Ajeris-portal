/**
 * Normalize study fields the admin UI renders.
 *
 * The API client renames snake_case keys before this runs. Read both casings.
 * Never invent an accession, image count, physician, or facility: a missing
 * value stays empty so the screen cannot show a different study's identity.
 */

export interface PatientNameParts {
  first: string
  last: string
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const

const STUDY_STATUSES: Record<string, string> = {
  in_review: 'In Review',
  in_progress: 'In Review',
  reviewing: 'In Review',
  completed: 'Completed',
  complete: 'Completed',
  error: 'Error',
  failed: 'Error',
  pending: 'Pending',
}

const STUDY_PRIORITIES: Record<string, string> = {
  stat: 'STAT',
  urgent: 'Urgent',
  routine: 'Routine',
  standard: 'Standard',
}

const BILLING_STATUSES: Record<string, string> = {
  paid: 'Paid',
  submitted: 'Submitted',
  pending: 'Pending',
  failed: 'Failed',
  not_started: 'Not Started',
}

const COMPLIANCE_STATUSES: Record<string, string> = {
  compliant: 'Compliant',
  flagged: 'Flagged',
  under_review: 'Under Review',
}

const TAT_STATUSES: Record<string, string> = {
  on_time: 'On Time',
  at_risk: 'At Risk',
  overdue: 'Overdue',
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function recordText(source: unknown, ...keys: string[]): string {
  if (!isPlainRecord(source)) return ''
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim() !== '') return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

export function recordNumber(source: unknown, ...keys: string[]): number | undefined {
  if (!isPlainRecord(source)) return undefined
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return undefined
}

function labelFrom(value: unknown, labels: Record<string, string>): string | undefined {
  if (value == null) return undefined
  const raw = typeof value === 'string' ? value.trim() : String(value).trim()
  if (!raw) return undefined
  const key = raw.toLowerCase().replace(/[\s-]+/g, '_')
  return labels[key] ?? raw
}

function splitFullName(value: string): PatientNameParts {
  const parts = value.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { first: '', last: '' }
  if (parts.length === 1) return { first: '', last: parts[0] }
  return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] }
}

/** First and last name from a string, a name object, or a study payload. */
export function patientNameFrom(value: unknown): PatientNameParts {
  if (typeof value === 'string') return splitFullName(value)
  if (!isPlainRecord(value)) return { first: '', last: '' }

  const nested = value.patientName ?? value.patient_name
  if (nested !== undefined && nested !== value) {
    const fromNested = patientNameFrom(nested)
    if (fromNested.first || fromNested.last) return fromNested
  }

  const first = recordText(value, 'first', 'firstName', 'first_name')
  const last = recordText(value, 'last', 'lastName', 'last_name')
  if (first || last) return { first, last }

  const full = recordText(value, 'name', 'fullName', 'full_name')
  if (full) return splitFullName(full)
  return { first: '', last: '' }
}

/** A single display line for a patient name in any of the shapes above. */
export function formatPatientName(value: unknown): string {
  const { first, last } = patientNameFrom(value)
  return [first, last].filter(Boolean).join(' ')
}

export function personNameFrom(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!isPlainRecord(value)) return ''
  const name = recordText(value, 'name', 'fullName', 'full_name')
  if (name) return name
  return [
    recordText(value, 'first', 'firstName', 'first_name'),
    recordText(value, 'last', 'lastName', 'last_name'),
  ].filter(Boolean).join(' ')
}

/** Facility name. A nested organization object becomes its name, not the object. */
export function organizationNameFrom(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!isPlainRecord(value)) return ''

  const nested = value.organization
  if (typeof nested === 'string' && nested.trim()) return nested.trim()
  if (isPlainRecord(nested)) {
    const name = recordText(nested, 'name', 'organizationName', 'organization_name')
    if (name) return name
  }

  return recordText(
    value,
    'organizationName',
    'organization_name',
    'hospital',
    'facilityName',
    'facility_name'
  )
}

/**
 * Option for the studies organization filter.
 * The value is the organization id when the payload has one, so the list
 * request can filter by id. The label is the facility name.
 */
export function organizationFilterOption(
  study: unknown
): { value: string; label: string } | null {
  if (!isPlainRecord(study)) return null
  const label = organizationNameFrom(study)
  const id = recordText(study, 'organizationId', 'organization_id')
  const value = id || label
  if (!value) return null
  return { value, label: label || value }
}

export function radiologistNameFrom(source: unknown): string {
  if (!isPlainRecord(source)) return personNameFrom(source)
  const direct = recordText(source, 'radiologist', 'assignedRadiologistName', 'assigned_radiologist_name')
  if (direct) return direct
  return personNameFrom(source.assignedRadiologist ?? source.assigned_radiologist)
}

export function imageCountFrom(source: unknown): number | undefined {
  const count = recordNumber(source, 'imageCount', 'image_count', 'numberOfImages', 'number_of_images')
  if (count !== undefined) return count
  if (isPlainRecord(source) && Array.isArray(source.images)) return source.images.length
  return recordNumber(source, 'images')
}

export function studyStatusFrom(value: unknown): string {
  return labelFrom(value, STUDY_STATUSES) ?? ''
}

/** Missing priority stays Routine, which is the list badge's non-urgent label. */
export function studyPriorityFrom(value: unknown): string {
  return labelFrom(value, STUDY_PRIORITIES) ?? 'Routine'
}

export function billingStatusFrom(value: unknown): string | undefined {
  return labelFrom(value, BILLING_STATUSES)
}

export function complianceStatusFrom(value: unknown): string | undefined {
  return labelFrom(value, COMPLIANCE_STATUSES)
}

export function tatStatusFrom(value: unknown): string | undefined {
  return labelFrom(value, TAT_STATUSES)
}

/** Calendar date from an ISO or date-only string, without shifting the day. */
export function formatDateOfBirth(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed)
  if (!match) return trimmed
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return trimmed
  return `${MONTHS[month - 1]} ${day}, ${match[1]}`
}

/** Age in years from a date-only or ISO date of birth. */
export function formatAge(value: unknown, today = new Date()): string {
  if (typeof value !== 'string') return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return ''
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return ''

  let age = today.getFullYear() - year
  const currentMonth = today.getMonth() + 1
  if (currentMonth < month || (currentMonth === month && today.getDate() < day)) age -= 1
  if (!Number.isInteger(age) || age < 0 || age > 130) return ''
  return age === 1 ? '1 year' : `${age} years`
}
