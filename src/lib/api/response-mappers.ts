/**
 * Response Mappers - TEMPORARY SOLUTION
 * 
 * This file contains mapping functions to handle differences between
 * the current backend API responses and what the frontend expects.
 * 
 * TODO: These mappers should be removed once the backend is updated
 * to match the frontend's expected data structures.
 * 
 * See docs/api-issues-for-tim.md for details on the mismatches.
 * 
 * IMPORTANT: The frontend data structures take priority. We are using
 * these mappers temporarily while waiting for backend updates.
 */

import { 
  User, 
  UserStatus,
  Organization, 
  Radiologist, 
  Study, 
  DashboardStats,
  AdminMember 
} from './types'
import { resolvePaginationMeta } from './utils/pagination'
import {
  billingStatusFrom,
  complianceStatusFrom,
  imageCountFrom,
  organizationNameFrom,
  patientNameFrom,
  personNameFrom,
  radiologistNameFrom,
  recordText,
  studyPriorityFrom,
  studyStatusFrom,
  tatStatusFrom,
} from '@/lib/studies/study-record'

const USER_STATUSES = {
  active: 'Active',
  inactive: 'Inactive',
  locked: 'Locked',
  pending: 'Pending',
  pending_verification: 'Pending',
  invited: 'Invited',
  suspended: 'Suspended',
} as const

const USER_STAT_KEYS = [
  'totalUsers',
  'total_users',
  'loggedInLast30Days',
  'logged_in_last_30_days',
  'awaitingVerification',
  'awaiting_verification',
  'healthcareStaff',
  'healthcare_staff',
] as const

function looksLikeUser(source: Record<string, unknown>): boolean {
  // /users/stats shares the /users URL prefix. Leave count payloads alone.
  if (USER_STAT_KEYS.some((key) => key in source)) return false
  return Boolean(
    textFrom(source, 'email') ||
    textFrom(source, 'firstName', 'first_name') ||
    textFrom(source, 'lastName', 'last_name') ||
    (
      textFrom(source, 'name', 'fullName', 'full_name') &&
      (source.role != null || source.status != null || 'isActive' in source || 'is_active' in source)
    )
  )
}

function userNameFrom(source: Record<string, unknown>): string {
  const explicit = textFrom(source, 'name', 'fullName', 'full_name')
  if (explicit) return explicit
  return [
    textFrom(source, 'firstName', 'first_name'),
    textFrom(source, 'lastName', 'last_name'),
  ].filter(Boolean).join(' ')
}

function organizationLabel(source: Record<string, unknown>): string {
  const organization = source.organization
  if (typeof organization === 'string' && organization.trim()) return organization.trim()
  if (isPlainRecord(organization)) {
    const nested = textFrom(organization, 'name', 'organizationName', 'organization_name')
    if (nested) return nested
  }
  return textFrom(source, 'organizationName', 'organization_name')
}

function organizationIdFrom(source: Record<string, unknown>): string {
  const direct = textFrom(source, 'organizationId', 'organization_id')
  if (direct) return direct
  return isPlainRecord(source.organization) ? textFrom(source.organization, 'id') : ''
}

function userStatusFrom(source: Record<string, unknown>): UserStatus {
  const raw = textFrom(source, 'status')
  if (raw) {
    const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_')
    const label = USER_STATUSES[key as keyof typeof USER_STATUSES]
    if (label) return label
    return raw as UserStatus
  }
  const active = booleanFrom(source, 'isActive', 'is_active')
  if (active === true) return 'Active'
  return 'Inactive'
}

/**
 * Maps an API user onto the platform user row.
 *
 * The client renames snake_case keys before this runs, and a detail response
 * may already be mapped. Read both casings. Join first and last name only when
 * they exist, so a missing part does not become the word "undefined". Status
 * labels match the users table. Count payloads such as /users/stats are
 * returned unchanged.
 */
export function mapApiUserToUser(apiUser: any): User {
  if (!isPlainRecord(apiUser) || !looksLikeUser(apiUser)) {
    return apiUser
  }

  const createdAt = textFrom(apiUser, 'createdAt', 'created_at')
  const updatedAt = textFrom(apiUser, 'updatedAt', 'updated_at')
  const lastActive = textFrom(apiUser, 'lastActive', 'last_active', 'lastLogin', 'last_login') || updatedAt
  const organizationId = organizationIdFrom(apiUser)

  return {
    id: textFrom(apiUser, 'id') || (apiUser._id == null ? '' : String(apiUser._id)),
    email: textFrom(apiUser, 'email'),
    name: userNameFrom(apiUser),
    role: textFrom(apiUser, 'role', 'userRole', 'user_role'),
    organization: organizationLabel(apiUser),
    organizationId: organizationId || undefined,
    status: userStatusFrom(apiUser),
    phone: textFrom(apiUser, 'phone') || undefined,
    lastLogin: textFrom(apiUser, 'lastLogin', 'last_login') || undefined,
    lastActive: lastActive || undefined,
    createdAt,
    updatedAt: updatedAt || createdAt,
    emailVerified: booleanFrom(apiUser, 'emailVerified', 'email_verified') ?? false,
    twoFactorEnabled: booleanFrom(apiUser, 'twoFactorEnabled', 'two_factor_enabled') ?? false,
  }
}

/**
 * Maps API dashboard stats to our DashboardStats type
 */
export function mapApiDashboardStats(apiStats: any): DashboardStats {
  return {
    totalStudies: Number(apiStats.totalStudies || apiStats.total_studies || 0),
    activeRadiologists: Number(apiStats.activeRadiologists || apiStats.active_radiologists || 0),
    pendingReports: Number(apiStats.pendingReports || apiStats.pending_reports || 0),
    criticalFindings: Number(apiStats.criticalFindings || apiStats.critical_findings || 0),
    averageTAT: apiStats.averageTAT || apiStats.average_tat || 0,
    studyVolumeTrend: apiStats.studyVolumeTrend || apiStats.study_volume_trend || [],
    // Handle nested data
    monthlyVolume: apiStats.monthlyVolume || apiStats.monthly_volume || [],
    recentActivity: apiStats.recentActivity || apiStats.recent_activity || [],
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textFrom(source: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim() !== '') return value
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

function numberFrom(source: Record<string, unknown>, ...keys: string[]): number | undefined {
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

function booleanFrom(source: Record<string, unknown>, ...keys: string[]): boolean | undefined {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'boolean') return value
  }
  return undefined
}

function labeledValue<T extends string>(
  value: unknown,
  labels: Record<string, T>,
  fallback: T
): T {
  const key = String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  return labels[key] ?? fallback
}

const ORGANIZATION_TYPES = {
  hospital: 'Hospital',
  clinic: 'Clinic',
  imaging_center: 'Imaging Center',
  private_practice: 'Private Practice',
} as const

const ORGANIZATION_STATUSES = {
  active: 'Active',
  suspended: 'Suspended',
  pending: 'Pending',
  inactive: 'Inactive',
} as const

const CONTRACT_STATUSES = {
  active: 'Active',
  expired: 'Expired',
  pending: 'Pending',
  none: 'None',
} as const

const BILLING_STATUSES = {
  current: 'Current',
  overdue: 'Overdue',
  pending: 'Pending',
} as const

const ONBOARDING_STATUSES = [
  'pending',
  'credentialing',
  'technical-setup',
  'testing',
  'live',
  'suspended',
] as const

type OnboardingStatusLabel = (typeof ONBOARDING_STATUSES)[number]

function onboardingFrom(value: string): OnboardingStatusLabel {
  const normalized = value.trim().toLowerCase()
  if ((ONBOARDING_STATUSES as readonly string[]).includes(normalized)) {
    return normalized as OnboardingStatusLabel
  }
  return 'live'
}

/**
 * Maps an organization payload onto the admin portal organization shape.
 *
 * The API client renames snake_case keys to camelCase before callers map
 * the body, and the detail request maps an organization that may already
 * be mapped. Read both casings, plus nested address and contact objects,
 * so street, counts, contract, and billing survive those passes.
 */
export function mapApiOrganizationToOrganization(apiOrg: any): Organization {
  const org: Record<string, unknown> = isPlainRecord(apiOrg) ? apiOrg : {}
  const address = isPlainRecord(org.address) ? org.address : {}
  const contact = isPlainRecord(org.contact) ? org.contact : {}
  const explicitHl7 = booleanFrom(org, 'hl7InterfaceEnabled', 'hl7_interface_enabled')
  const aeTitle = textFrom(org, 'aeTitle', 'ae_title')
  const hl7Endpoint = textFrom(org, 'hl7Endpoint', 'hl7_endpoint')

  return {
    id: String(apiOrg?.id ?? ''),
    name: apiOrg?.name,
    type: labeledValue(org.type, ORGANIZATION_TYPES, 'Hospital'),
    address: {
      street: textFrom(org, 'addressLine1', 'address_line1')
        || textFrom(address, 'street', 'line1', 'addressLine1')
        || (typeof org.address === 'string' ? org.address : ''),
      city: textFrom(org, 'city') || textFrom(address, 'city'),
      state: textFrom(org, 'state') || textFrom(address, 'state'),
      zip: textFrom(org, 'zipCode', 'zip_code', 'zip') || textFrom(address, 'zip', 'zipCode', 'zip_code'),
    },
    contact: {
      name: textFrom(org, 'contactName', 'contact_name') || textFrom(contact, 'name') || 'Primary Contact',
      email: textFrom(org, 'email', 'contactEmail') || textFrom(contact, 'email'),
      phone: textFrom(org, 'phone', 'contactPhone') || textFrom(contact, 'phone'),
    },
    status: labeledValue(org.status, ORGANIZATION_STATUSES, 'Active'),
    contractStatus: labeledValue(org.contractStatus ?? org.contract_status, CONTRACT_STATUSES, 'Active'),
    contractExpiry: textFrom(org, 'contractExpiry', 'contract_expiry', 'contractExpiryDate') || undefined,
    userCount: numberFrom(org, 'userCount', 'user_count') ?? 0,
    studyCount: numberFrom(org, 'studyCount', 'study_count') ?? 0,
    monthlyVolume: numberFrom(org, 'monthlyVolume', 'monthly_volume') ?? 0,
    billingStatus: labeledValue(org.billingStatus ?? org.billing_status, BILLING_STATUSES, 'Current'),
    outstandingBalance: numberFrom(org, 'outstandingBalance', 'outstanding_balance') ?? 0,
    createdAt: textFrom(org, 'createdAt', 'created_at') || new Date().toISOString(),
    lastActivity: textFrom(org, 'lastActivity', 'last_activity', 'updatedAt', 'updated_at') || new Date().toISOString(),
    aeTitle,
    datastoreId: textFrom(org, 'datastoreId', 'datastore_id'),
    hl7InterfaceEnabled: explicitHl7 ?? Boolean(hl7Endpoint || aeTitle),
    hl7Endpoint: hl7Endpoint || undefined,
    hl7Port: numberFrom(org, 'hl7Port', 'hl7_port'),
    hl7Version: textFrom(org, 'hl7Version', 'hl7_version') || undefined,
    pacsSystem: textFrom(org, 'pacsSystem', 'pacs_system') || undefined,
    // snakeToCamel("pacs_ae_title") is pacsAeTitle, not pacsAETitle.
    pacsAETitle: textFrom(org, 'pacsAETitle', 'pacsAeTitle', 'pacs_ae_title') || undefined,
    onboardingStatus: onboardingFrom(textFrom(org, 'onboardingStatus', 'onboarding_status')),
    onboardingStartDate: textFrom(org, 'onboardingStartDate', 'onboarding_start_date') || undefined,
    goLiveDate: textFrom(org, 'goLiveDate', 'go_live_date') || undefined,
    lastTestDate: textFrom(org, 'lastTestDate', 'last_test_date') || undefined,
  }
}

const EMPTY_WEEK = {
  monday: null,
  tuesday: null,
  wednesday: null,
  thursday: null,
  friday: null,
  saturday: null,
  sunday: null,
}

const RADIOLOGIST_STATUSES = {
  active: 'Active',
  inactive: 'Inactive',
  suspended: 'Suspended',
  on_leave: 'On Leave',
} as const

type RadiologistStatusLabel = (typeof RADIOLOGIST_STATUSES)[keyof typeof RADIOLOGIST_STATUSES]

const AVAILABILITY_STATUSES = {
  available: 'Available',
  on_call: 'On Call',
  busy: 'Busy',
  off_duty: 'Off Duty',
  on_leave: 'On Leave',
  offline: 'Off Duty',
} as const

type AvailabilityStatusLabel = (typeof AVAILABILITY_STATUSES)[keyof typeof AVAILABILITY_STATUSES]

function normalizedKey(value: unknown): string {
  return String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function stringListFrom(records: Record<string, unknown>[], ...keys: string[]): string[] | undefined {
  for (const record of records) {
    for (const key of keys) {
      const value = record[key]
      if (Array.isArray(value) && value.length > 0) {
        return value.filter((item): item is string => typeof item === 'string')
      }
    }
  }
  return undefined
}

/**
 * Maps an API radiologist onto the admin list and detail shape.
 *
 * The client renames snake_case keys before this runs, and a detail response
 * may already be mapped. Read both casings, plus the nested credentials,
 * performance, and availability objects. Portal-only names such as
 * studiesCompleted and averageTAT mean the hours-to-minutes conversion
 * already happened, so a second pass must not scale those numbers again.
 * Suspended and on-leave stay distinct from active.
 */
export function mapApiRadiologistToRadiologist(apiRad: any): Radiologist {
  const source: Record<string, unknown> = isPlainRecord(apiRad) ? apiRad : {}
  const credentials = isPlainRecord(source.credentials) ? source.credentials : {}
  const performance = mapRadiologistPerformance(source)
  const reportedQuality = reportedQualityScore(source)
  const accuracyRate = numberFrom(source, 'accuracyRate', 'accuracy_rate')
    ?? (reportedQuality == null ? undefined : reportedQuality * 20)
  const availability = isPlainRecord(source.availability) ? source.availability : {}
  const workload = isPlainRecord(source.workload) ? source.workload : {}
  const malpractice = mapMalpractice(source, credentials)

  const explicitName = textFrom(source, 'name')
  let firstName = textFrom(source, 'firstName', 'first_name')
  let lastName = textFrom(source, 'lastName', 'last_name')
  const name = explicitName || [firstName, lastName].filter(Boolean).join(' ')
  if (!firstName && !lastName && name) {
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length === 1) {
      lastName = parts[0]
    } else {
      lastName = parts[parts.length - 1]
      firstName = parts.slice(0, -1).join(' ')
    }
  }
  const createdAt = textFrom(source, 'created', 'createdAt', 'created_at', 'joinedDate') || new Date().toISOString()
  const lastActive = textFrom(source, 'lastActive', 'last_active', 'updatedAt', 'updated_at') || new Date().toISOString()
  const availabilityValue = isPlainRecord(source.availability)
    ? availability.status
    : (source.availability ?? source.availabilityStatus ?? source.availability_status)
  const schedule = isPlainRecord(availability.schedule)
    ? availability.schedule
    : isPlainRecord(source.schedule)
      ? source.schedule
      : EMPTY_WEEK

  return {
    id: textFrom(source, 'id') || (source._id == null ? '' : String(source._id)),
    name,
    firstName,
    lastName,
    email: textFrom(source, 'email'),
    phone: textFrom(credentials, 'phone') || textFrom(source, 'phone'),
    profileImage: textFrom(source, 'profileImage', 'profile_image', 'avatarUrl', 'avatar_url') || undefined,
    specialties: stringListFrom([source], 'subspecialties', 'specialties') ?? [],
    credentials: {
      degree: textFrom(credentials, 'degree') || textFrom(source, 'degree') || 'MD',
      boardCertifications: stringListFrom([credentials, source], 'boardCertifications', 'board_certifications') ?? [],
      licenseNumber: textFrom(credentials, 'licenseNumber', 'license_number')
        || textFrom(source, 'stateLicense', 'state_license', 'licenseNumber', 'license_number'),
      licenseState: textFrom(credentials, 'licenseState', 'license_state')
        || textFrom(source, 'licenseState', 'license_state')
        || 'CA',
      licenseExpiry: textFrom(credentials, 'licenseExpiry', 'license_expiry')
        || textFrom(source, 'licenseExpiry', 'license_expiry'),
      npiNumber: textFrom(credentials, 'npiNumber', 'npi_number')
        || textFrom(source, 'npiNumber', 'npi_number'),
      credentialingStatus: textFrom(credentials, 'credentialingStatus', 'credentialing_status')
        || textFrom(source, 'credentialingStatus', 'credentialing_status')
        || 'approved',
      credentialingDate: textFrom(credentials, 'credentialingDate', 'credentialing_date')
        || textFrom(source, 'credentialingDate', 'credentialing_date')
        || undefined,
      modioHealthVerified: booleanFrom(credentials, 'modioHealthVerified', 'modio_health_verified')
        ?? booleanFrom(source, 'modioHealthVerified', 'modio_health_verified')
        ?? false,
      modioHealthId: textFrom(credentials, 'modioHealthId', 'modio_health_id')
        || textFrom(source, 'modioHealthId', 'modio_health_id')
        || undefined,
      malpracticeInsurance: malpractice,
    },
    performance,
    availability: {
      status: mapAvailabilityStatus(availabilityValue),
      schedule,
      timezone: textFrom(availability, 'timezone') || textFrom(source, 'timezone') || 'America/Los_Angeles',
      nextAvailable: textFrom(availability, 'nextAvailable', 'next_available')
        || textFrom(source, 'nextAvailable', 'next_available')
        || new Date().toISOString(),
    },
    workload: {
      currentQueue: numberFrom(workload, 'currentQueue', 'current_queue') ?? 0,
      assignedStudies: numberFrom(workload, 'assignedStudies', 'assigned_studies') ?? 0,
      completedToday: numberFrom(workload, 'completedToday', 'completed_today') ?? 0,
      pendingReviews: numberFrom(workload, 'pendingReviews', 'pending_reviews') ?? 0,
      priorityStudies: numberFrom(workload, 'priorityStudies', 'priority_studies') ?? 0,
    },
    status: radiologistStatusFrom(source.status),
    yearsOfExperience: numberFrom(source, 'yearsOfExperience', 'yearsExperience', 'years_experience') ?? 0,
    joinedDate: createdAt,
    created: createdAt,
    createdAt,
    lastActive,
    updatedAt: lastActive,
    preferredModalities: stringListFrom([source], 'preferredModalities', 'preferred_modalities') ?? [],
    languages: stringListFrom([source], 'languages') ?? ['English'],
    hospitalAffiliations: stringListFrom([source], 'hospitalAffiliations', 'hospital_affiliations') ?? [],
    subspecialties: stringListFrom([source], 'subspecialties') ?? [],
    turnaroundTimePreference: textFrom(source, 'turnaroundTimePreference', 'turnaroundPreference', 'turnaround_preference') || 'Routine',
    maxDailyStudies: numberFrom(source, 'maxDailyStudies', 'max_daily_studies') || 100,
    currentDailyLoad: numberFrom(source, 'currentDailyLoad', 'current_daily_load') ?? 0,
    qualityScore: numberFrom(source, 'qualityScore', 'quality_score') ?? reportedQuality ?? 4.5,
    responseTime: numberFrom(source, 'responseTime', 'response_time') || 30,
    communicationRating: numberFrom(source, 'communicationRating', 'communication_rating') || 4.5,
    notes: textFrom(source, 'notes') || undefined,
    resumeUrl: textFrom(source, 'resumeUrl', 'resume_url') || undefined,
    studiesReviewed: numberFrom(source, 'studiesReviewed', 'studies_reviewed') ?? performance.studiesCompleted,
    accuracyRate,
    isAvailable: ['available', 'on_call'].includes(normalizedKey(availabilityValue)),
  } as Radiologist
}

function reportedQualityScore(source: Record<string, unknown>): number | undefined {
  const performance = isPlainRecord(source.performance) ? source.performance : {}
  const fromPerformance = numberFrom(performance, 'qualityScore', 'quality_score')
  if (fromPerformance != null) return fromPerformance
  // A mapped record stores a display qualityScore that defaults to 4.5.
  // That default is not a reported score, so don't turn it into an accuracy rate.
  const alreadyMapped = 'studiesCompleted' in performance
    || 'averageTAT' in performance
    || 'studiesCompletedToday' in performance
    || 'accuracyRate' in performance
  if (alreadyMapped) return undefined
  return numberFrom(source, 'qualityScore', 'quality_score')
}

function mapRadiologistPerformance(source: Record<string, unknown>) {
  const performance = isPlainRecord(source.performance) ? source.performance : {}
  const alreadyMapped = 'studiesCompleted' in performance
    || 'averageTAT' in performance
    || 'studiesCompletedToday' in performance
    || 'accuracyRate' in performance

  if (alreadyMapped) {
    return {
      studiesCompleted: numberFrom(performance, 'studiesCompleted') ?? 0,
      studiesCompletedToday: numberFrom(performance, 'studiesCompletedToday') ?? 0,
      averageTAT: numberFrom(performance, 'averageTAT') ?? 0,
      accuracyRate: numberFrom(performance, 'accuracyRate') ?? 0,
      totalReads: numberFrom(performance, 'totalReads') ?? 0,
      criticalFindingsRate: numberFrom(performance, 'criticalFindingsRate') ?? 0,
      amendmentRate: numberFrom(performance, 'amendmentRate') ?? 0,
    }
  }

  const quality = numberFrom(performance, 'qualityScore', 'quality_score')
  return {
    studiesCompleted: numberFrom(performance, 'completedStudies', 'completed_studies') ?? 0,
    studiesCompletedToday: numberFrom(performance, 'studiesToday', 'studies_today') ?? 0,
    // The API reports turnaround in hours. The list renders minutes.
    averageTAT: (numberFrom(performance, 'averageTat', 'average_tat') ?? 0) * 60,
    accuracyRate: (quality ?? 4.5) * 20,
    totalReads: numberFrom(performance, 'totalReads', 'total_reads') ?? 0,
    criticalFindingsRate: numberFrom(performance, 'criticalFindingsRate', 'critical_findings_rate') ?? 0,
    amendmentRate: numberFrom(performance, 'amendmentRate', 'amendment_rate') ?? 0,
  }
}

function mapMalpractice(source: Record<string, unknown>, credentials: Record<string, unknown>) {
  const nested = isPlainRecord(credentials.malpracticeInsurance)
    ? credentials.malpracticeInsurance
    : isPlainRecord(credentials.malpractice_insurance)
      ? credentials.malpractice_insurance
      : isPlainRecord(source.malpracticeInsurance)
        ? source.malpracticeInsurance
        : isPlainRecord(source.malpractice_insurance)
          ? source.malpractice_insurance
          : {}
  return {
    carrier: textFrom(nested, 'carrier'),
    policyNumber: textFrom(nested, 'policyNumber', 'policy_number'),
    coverageAmount: textFrom(nested, 'coverageAmount', 'coverage_amount'),
    expiryDate: textFrom(nested, 'expiryDate', 'expiry_date'),
  }
}

function radiologistStatusFrom(value: unknown): RadiologistStatusLabel {
  return RADIOLOGIST_STATUSES[normalizedKey(value) as keyof typeof RADIOLOGIST_STATUSES] ?? 'Active'
}

function mapAvailabilityStatus(status: unknown): AvailabilityStatusLabel {
  return AVAILABILITY_STATUSES[normalizedKey(status) as keyof typeof AVAILABILITY_STATUSES] ?? 'Off Duty'
}

/**
 * Maps an API study onto the fields the studies list and detail page render.
 *
 * The client has already renamed snake_case keys. Accession numbers, image
 * counts, and people come only from the payload. A missing organization is an
 * empty string, not an object, so the table can render it.
 */
export function mapApiStudyToStudy(apiStudy: any): Study {
  const source: Record<string, unknown> = isPlainRecord(apiStudy) ? apiStudy : {}
  const patientName = patientNameFrom(source)
  const accession = recordText(source, 'accession', 'accessionNumber', 'accession_number')
  const mrn = recordText(source, 'mrn', 'patientMRN', 'patientMrn', 'patient_mrn')
  const imageCount = imageCountFrom(source)
  const organization = organizationNameFrom(source)
  const radiologistName = radiologistNameFrom(source)
  const assignedRadiologistId = recordText(
    source,
    'assignedRadiologistId',
    'assigned_radiologist_id'
  )
  const modality = recordText(source, 'modality')
  const bodyPart = recordText(source, 'bodyPart', 'body_part')
  const description =
    recordText(source, 'studyDescription', 'study_description', 'description') ||
    [modality, bodyPart].filter(Boolean).join(' ')
  const referringPhysician = personNameFrom(
    source.referringPhysician ?? source.referring_physician
  )
  const createdAt = recordText(source, 'createdAt', 'created_at')
  const clinicalHistory = recordText(
    source,
    'clinicalHistory',
    'clinical_history',
    'indication'
  )
  const reportContent = recordText(source, 'reportContent', 'report_content', 'reportText', 'report')
  const dateOfBirth = recordText(source, 'dateOfBirth', 'date_of_birth', 'dob', 'patientDob')
  const gender = recordText(source, 'gender', 'sex')

  return {
    id: recordText(source, 'id') || (source._id == null ? '' : String(source._id)),
    accession,
    patientName,
    mrn,
    status: studyStatusFrom(source.status) as Study['status'],
    priority: studyPriorityFrom(source.priority) as Study['priority'],
    modality,
    organization,
    organizationId: recordText(source, 'organizationId', 'organization_id') || undefined,
    organizationName: organization || undefined,
    assignedRadiologist: radiologistName || undefined,
    assignedRadiologistName: radiologistName || undefined,
    createdAt,
    updatedAt: recordText(source, 'updatedAt', 'updated_at') || undefined,
    bodyPart: bodyPart || undefined,
    studyDescription: description || undefined,
    imageCount,
    studyDate: recordText(source, 'studyDate', 'study_date') || undefined,
    billingStatus: billingStatusFrom(source.billingStatus ?? source.billing_status),
    compliance: complianceStatusFrom(source.compliance),
    tat: tatStatusFrom(source.tat ?? source.tatStatus ?? source.tat_status),
    // Aliases already read by the studies table and detail page.
    accessionNumber: accession,
    patientMRN: mrn,
    patientId: recordText(source, 'patientId', 'patient_id') || undefined,
    images: imageCount,
    requestDate: recordText(source, 'requestDate', 'request_date') || createdAt || undefined,
    referringPhysician: referringPhysician || undefined,
    studyType: recordText(source, 'studyType', 'study_type') || modality || undefined,
    radiologist: radiologistName || undefined,
    reportStatus: recordText(source, 'reportStatus', 'report_status') || undefined,
    assignedRadiologistId: assignedRadiologistId || undefined,
    clinicalHistory: clinicalHistory || undefined,
    reportContent: reportContent || undefined,
    dateOfBirth: dateOfBirth || undefined,
    gender: gender || undefined,
    technologist: recordText(source, 'technologist') || undefined,
    studyInstanceUid: recordText(
      source,
      'studyInstanceUid',
      'studyInstanceUID',
      'study_instance_uid'
    ) || undefined,
  } as Study
}

/**
 * Generic response mapper for paginated responses
 */
export function mapPaginatedResponse<T>(
  response: any,
  itemMapper: (item: any) => T
): {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  }
} {
  console.log('=== mapPaginatedResponse called ===');
  console.log('Response structure:', {
    hasData: !!response.data,
    hasItems: !!response.items,
    hasResults: !!response.results,
    hasMeta: !!response.meta,
    hasPagination: !!response.pagination,
    responseKeys: Object.keys(response || {})
  });
  
  // If response is already an array (like radiologists endpoint), handle it directly
  if (Array.isArray(response)) {
    console.log('Response is an array, wrapping it');
    return {
      data: response.map(itemMapper),
      meta: {
        page: 1,
        limit: response.length,
        total: response.length,
        hasMore: false
      }
    };
  }
  
  // Handle different pagination formats
  const data = response.data || response.items || response.results || []
  const items = Array.isArray(data) ? data : []
  const meta = resolvePaginationMeta(response, {
    defaultLimit: 20,
    totalFallback: 0,
  })
  
  console.log('Extracted data array length:', items.length);
  console.log('Meta object:', meta);

  const result = {
    data: items.map(itemMapper),
    meta: {
      page: meta.page,
      limit: meta.limit,
      total: meta.total,
      hasMore: meta.hasMore,
    },
  }
  
  console.log('Final mapped result:', {
    dataLength: result.data.length,
    meta: result.meta
  });
  
  return result;
}

/**
 * Error response mapper
 */
export function mapApiError(error: any): {
  code: string
  message: string
  details?: any
} {
  // Handle different error formats from the API
  if (error.response?.data) {
    const apiError = error.response.data
    return {
      code: apiError.code || apiError.error_code || 'UNKNOWN_ERROR',
      message: apiError.message || apiError.error_message || 'An error occurred',
      details: apiError.details || apiError.errors || {},
    }
  }

  return {
    code: 'NETWORK_ERROR',
    message: error.message || 'Network error occurred',
    details: {},
  }
}

/**
 * Date formatter helper
 * Handles different date formats from the API
 */
export function formatApiDate(date: any): string {
  if (!date) return ''
  
  // Handle different date formats
  if (date instanceof Date) {
    return date.toISOString()
  }
  
  if (typeof date === 'string') {
    // Already in ISO format
    if (date.includes('T')) {
      return date
    }
    // Convert other formats
    return new Date(date).toISOString()
  }
  
  if (typeof date === 'number') {
    // Unix timestamp
    return new Date(date * 1000).toISOString()
  }
  
  return ''
}

/**
 * Helper to safely extract nested values
 */
export function safeGet(obj: any, path: string, defaultValue: any = null): any {
  const keys = path.split('.')
  let result = obj

  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = result[key]
    } else {
      return defaultValue
    }
  }

  return result ?? defaultValue
}