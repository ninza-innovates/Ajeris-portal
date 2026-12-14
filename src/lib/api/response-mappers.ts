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

/**
 * Maps API user response to our User type
 * Use this if the API returns different field names
 */
export function mapApiUserToUser(apiUser: any): User {
  // Debug logging to understand the data structure
  if (process.env.NODE_ENV === 'development' && apiUser.organization && typeof apiUser.organization === 'object') {
    console.log('User organization object:', apiUser.organization)
  }
  
  return {
    id: apiUser.id || apiUser._id,
    email: apiUser.email,
    name: apiUser.name || `${apiUser.firstName} ${apiUser.lastName}`.trim(),
    role: apiUser.role || apiUser.userRole,
    status: apiUser.status || (apiUser.isActive ? 'active' : 'inactive'),
    organization: typeof apiUser.organization === 'object' && apiUser.organization !== null ? (apiUser.organization.name || 'No Organization') : (apiUser.organization || apiUser.organizationName || 'No Organization'),
    organizationId: apiUser.organizationId || apiUser.organization_id,
    lastLogin: apiUser.lastLogin || apiUser.last_login,
    createdAt: apiUser.createdAt || apiUser.created_at,
    updatedAt: apiUser.updatedAt || apiUser.updated_at,
    // Add any additional mappings as needed
    emailVerified: apiUser.emailVerified || apiUser.email_verified || false,
    twoFactorEnabled: apiUser.twoFactorEnabled || apiUser.two_factor_enabled || false,
    lastActive: apiUser.lastActive || apiUser.last_active || apiUser.updatedAt || apiUser.updated_at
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

/**
 * Maps API radiologist response to our Radiologist type
 * TEMPORARY: Backend returns different structure than frontend expects
 */
export function mapApiRadiologistToRadiologist(apiRad: any): Radiologist {
  const name = apiRad.name || `${apiRad.first_name || ''} ${apiRad.last_name || ''}`.trim()
  
  return {
    id: String(apiRad.id),
    name,
    email: apiRad.email,
    phone: apiRad.phone || '',
    profileImage: apiRad.profile_image || apiRad.avatar_url,
    specialties: apiRad.subspecialties || apiRad.specialties || [],
    credentials: {
      degree: apiRad.degree || 'MD',
      boardCertifications: apiRad.board_certifications || [],
      licenseNumber: apiRad.state_license || apiRad.license_number || '',
      licenseState: apiRad.license_state || 'CA',
      licenseExpiry: apiRad.license_expiry || '',
      npiNumber: apiRad.npi_number || '',
      credentialingStatus: apiRad.credentialing_status || 'approved',
      credentialingDate: apiRad.credentialing_date,
      modioHealthVerified: apiRad.modio_health_verified || false,
      modioHealthId: apiRad.modio_health_id,
      malpracticeInsurance: apiRad.malpractice_insurance || {
        carrier: '',
        policyNumber: '',
        coverageAmount: '',
        expiryDate: ''
      }
    },
    performance: {
      studiesCompleted: apiRad.performance?.completed_studies || 0,
      studiesCompletedToday: apiRad.performance?.studies_today || 0,
      averageTAT: (apiRad.performance?.average_tat || 0) * 60, // Convert hours to minutes
      accuracyRate: (apiRad.performance?.quality_score || 4.5) * 20, // Convert 5-point to percentage
      totalReads: apiRad.performance?.total_reads || 0,
      criticalFindingsRate: apiRad.performance?.critical_findings_rate || 0,
      amendmentRate: apiRad.performance?.amendment_rate || 0
    },
    availability: {
      status: mapAvailabilityStatus(apiRad.availability_status),
      schedule: apiRad.schedule || {
        monday: null,
        tuesday: null,
        wednesday: null,
        thursday: null,
        friday: null,
        saturday: null,
        sunday: null
      },
      timezone: apiRad.timezone || 'America/Los_Angeles',
      nextAvailable: apiRad.next_available || new Date().toISOString()
    },
    workload: {
      currentQueue: apiRad.workload?.current_queue || 0,
      assignedStudies: apiRad.workload?.assigned_studies || 0,
      completedToday: apiRad.workload?.completed_today || 0,
      pendingReviews: apiRad.workload?.pending_reviews || 0,
      priorityStudies: apiRad.workload?.priority_studies || 0
    },
    status: apiRad.status === 'active' ? 'Active' : apiRad.status === 'inactive' ? 'Inactive' : 'Active',
    yearsOfExperience: apiRad.years_experience || 0,
    joinedDate: apiRad.created_at || new Date().toISOString(),
    lastActive: apiRad.last_active || apiRad.updated_at || new Date().toISOString(),
    preferredModalities: apiRad.preferred_modalities || [],
    languages: apiRad.languages || ['English'],
    hospitalAffiliations: apiRad.hospital_affiliations || [],
    subspecialties: apiRad.subspecialties || [],
    turnaroundTimePreference: apiRad.turnaround_preference || 'Routine',
    maxDailyStudies: apiRad.max_daily_studies || 100,
    currentDailyLoad: apiRad.current_daily_load || 0,
    qualityScore: apiRad.quality_score || 4.5,
    responseTime: apiRad.response_time || 30,
    communicationRating: apiRad.communication_rating || 4.5,
    notes: apiRad.notes,
    resumeUrl: apiRad.resume_url || apiRad.resumeUrl
  }
}

function mapAvailabilityStatus(status: string): 'Available' | 'On Call' | 'Busy' | 'Off Duty' | 'On Leave' {
  const statusMap: Record<string, any> = {
    'available': 'Available',
    'on_call': 'On Call',
    'busy': 'Busy',
    'off_duty': 'Off Duty',
    'on_leave': 'On Leave',
    'offline': 'Off Duty'
  }
  return statusMap[status?.toLowerCase()] || 'Off Duty'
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