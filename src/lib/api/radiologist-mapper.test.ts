import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mapApiRadiologistToRadiologist } from './response-mappers'
import { convertKeysSnakeToCamel } from './utils/case-converter'

const rawRadiologist = {
  id: 7,
  first_name: 'Sarah',
  last_name: 'Chen',
  email: 'sarah@example.com',
  phone: '555-0100',
  profile_image: 'https://cdn.example/sarah.jpg',
  subspecialties: ['Neuroradiology'],
  degree: 'DO',
  board_certifications: ['ABR'],
  state_license: 'A12345',
  license_state: 'NY',
  license_expiry: '2027-06-30',
  npi_number: '1555123456',
  credentialing_status: 'pending',
  years_experience: 12,
  availability_status: 'on_call',
  status: 'suspended',
  created_at: '2022-03-15T00:00:00.000Z',
  last_active: '2026-03-01T18:00:00.000Z',
  preferred_modalities: ['MRI', 'CT'],
  languages: ['English', 'Mandarin'],
  hospital_affiliations: ['City General Hospital'],
  quality_score: 4.8,
  performance: {
    completed_studies: 100,
    studies_today: 4,
    average_tat: 2,
    quality_score: 4.8,
    total_reads: 120,
    critical_findings_rate: 1.5,
    amendment_rate: 0.4,
  },
  workload: {
    current_queue: 3,
    assigned_studies: 5,
    completed_today: 4,
    pending_reviews: 1,
    priority_studies: 2,
  },
  resume_url: 'https://cdn.example/cv.pdf',
}

describe('mapApiRadiologistToRadiologist', () => {
  it('keeps identity, license, and performance after snake_case keys are converted', () => {
    const mapped = mapApiRadiologistToRadiologist(convertKeysSnakeToCamel(rawRadiologist)) as ReturnType<typeof mapApiRadiologistToRadiologist> & {
      name: string
      firstName: string
      lastName: string
      created: string
      credentials: {
        degree: string
        licenseNumber: string
        licenseState: string
        npiNumber: string
        credentialingStatus: string
        boardCertifications: string[]
      }
      performance: {
        studiesCompleted: number
        studiesCompletedToday: number
        averageTAT: number
        accuracyRate: number
        totalReads: number
      }
      availability: { status: string }
      workload: { currentQueue: number; priorityStudies: number }
      status: string
      yearsOfExperience: number
      joinedDate: string
      lastActive: string
      preferredModalities: string[]
      qualityScore: number
      profileImage?: string
      resumeUrl?: string
      studiesReviewed?: number
      accuracyRate?: number
      isAvailable?: boolean
    }

    assert.equal(mapped.id, '7')
    assert.equal(mapped.name, 'Sarah Chen')
    assert.equal(mapped.firstName, 'Sarah')
    assert.equal(mapped.lastName, 'Chen')
    assert.equal(mapped.email, 'sarah@example.com')
    assert.equal(mapped.profileImage, 'https://cdn.example/sarah.jpg')
    assert.deepEqual(mapped.specialties, ['Neuroradiology'])
    assert.equal(mapped.credentials.degree, 'DO')
    assert.equal(mapped.credentials.licenseNumber, 'A12345')
    assert.equal(mapped.credentials.licenseState, 'NY')
    assert.equal(mapped.credentials.npiNumber, '1555123456')
    assert.equal(mapped.credentials.credentialingStatus, 'pending')
    assert.deepEqual(mapped.credentials.boardCertifications, ['ABR'])
    assert.equal(mapped.yearsOfExperience, 12)
    assert.equal(mapped.status, 'Suspended')
    assert.equal(mapped.availability.status, 'On Call')
    assert.equal(mapped.isAvailable, true)
    assert.equal(mapped.joinedDate, '2022-03-15T00:00:00.000Z')
    assert.equal(mapped.created, '2022-03-15T00:00:00.000Z')
    assert.equal(mapped.lastActive, '2026-03-01T18:00:00.000Z')
    assert.equal(mapped.performance.studiesCompleted, 100)
    assert.equal(mapped.performance.studiesCompletedToday, 4)
    assert.equal(mapped.performance.averageTAT, 120)
    assert.equal(mapped.performance.accuracyRate, 96)
    assert.equal(mapped.performance.totalReads, 120)
    assert.equal(mapped.studiesReviewed, 100)
    assert.equal(mapped.accuracyRate, 96)
    assert.equal(mapped.workload.currentQueue, 3)
    assert.equal(mapped.workload.priorityStudies, 2)
    assert.deepEqual(mapped.preferredModalities, ['MRI', 'CT'])
    assert.equal(mapped.qualityScore, 4.8)
    assert.equal(mapped.resumeUrl, 'https://cdn.example/cv.pdf')
  })

  it('does not rescale performance or rewrite status when mapped twice', () => {
    const once = mapApiRadiologistToRadiologist(convertKeysSnakeToCamel(rawRadiologist))
    const twice = mapApiRadiologistToRadiologist(once) as typeof once & {
      name: string
      created: string
      credentials: { licenseState: string; degree: string }
      performance: { averageTAT: number; accuracyRate: number; studiesCompleted: number }
      availability: { status: string }
      status: string
      yearsOfExperience: number
    }

    assert.equal(twice.name, 'Sarah Chen')
    assert.equal(twice.credentials.licenseState, 'NY')
    assert.equal(twice.credentials.degree, 'DO')
    assert.equal(twice.yearsOfExperience, 12)
    assert.equal(twice.status, 'Suspended')
    assert.equal(twice.availability.status, 'On Call')
    assert.equal(twice.performance.averageTAT, 120)
    assert.equal(twice.performance.accuracyRate, 96)
    assert.equal(twice.performance.studiesCompleted, 100)
    assert.equal(twice.created, '2022-03-15T00:00:00.000Z')
    assert.equal((twice as { accuracyRate?: number }).accuracyRate, 96)
  })

  it('keeps a suspended radiologist suspended and leaves a missing name blank', () => {
    const mapped = mapApiRadiologistToRadiologist({
      id: 'rad-2',
      status: 'on_leave',
      email: 'pat@example.com',
    }) as { name: string; status: string; availability: { status: string }; accuracyRate?: number }

    assert.equal(mapped.name, '')
    assert.equal(mapped.status, 'On Leave')
    assert.equal(mapped.availability.status, 'Off Duty')
    assert.equal(mapped.accuracyRate, undefined)
  })
})
