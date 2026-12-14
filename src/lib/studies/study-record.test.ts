import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mapApiStudyToStudy } from '@/lib/api/response-mappers'
import { convertKeysSnakeToCamel } from '@/lib/api/utils/case-converter'
import {
  formatAge,
  formatDateOfBirth,
  formatPatientName,
  imageCountFrom,
  organizationNameFrom,
  patientNameFrom,
} from './study-record'

const rawStudy = {
  id: 'study-42',
  accession_number: 'ACC-10042',
  patient_name: 'Maria Elena Garcia',
  patient_mrn: 'MRN-7781',
  patient_id: 'PID-19',
  date_of_birth: '1980-01-15',
  sex: 'F',
  study_date: '2026-03-02',
  modality: 'MR',
  body_part: 'Brain',
  priority: 'stat',
  status: 'completed',
  organization_id: 'org-7',
  organization: { name: 'City Medical Center' },
  assigned_radiologist: { id: 'rad-3', first_name: 'Sarah', last_name: 'Chen' },
  image_count: 86,
  referring_physician: { name: 'Dr. Priya Shah' },
  clinical_history: 'Headache for two weeks',
  billing_status: 'pending',
  compliance: 'under_review',
  tat_status: 'on_time',
  created_at: '2026-03-02T15:04:00.000Z',
}

describe('mapApiStudyToStudy', () => {
  it('keeps identity, counts, and facility after snake_case keys are converted', () => {
    const mapped = mapApiStudyToStudy(convertKeysSnakeToCamel(rawStudy)) as ReturnType<typeof mapApiStudyToStudy> & {
      accessionNumber?: string
      patientMRN?: string
      radiologist?: string
      referringPhysician?: string
      organizationName?: string
      clinicalHistory?: string
      dateOfBirth?: string
      gender?: string
      patientId?: string
      organizationId?: string
      billingStatus?: string
      compliance?: string
      tat?: string
    }

    assert.equal(mapped.id, 'study-42')
    assert.equal(mapped.accession, 'ACC-10042')
    assert.equal(mapped.accessionNumber, 'ACC-10042')
    assert.deepEqual(mapped.patientName, { first: 'Maria Elena', last: 'Garcia' })
    assert.equal(formatPatientName(mapped.patientName), 'Maria Elena Garcia')
    assert.equal(mapped.mrn, 'MRN-7781')
    assert.equal(mapped.patientMRN, 'MRN-7781')
    assert.equal(mapped.patientId, 'PID-19')
    assert.equal(mapped.dateOfBirth, '1980-01-15')
    assert.equal(mapped.gender, 'F')
    assert.equal(mapped.status, 'Completed')
    assert.equal(mapped.priority, 'STAT')
    assert.equal(mapped.modality, 'MR')
    assert.equal(mapped.bodyPart, 'Brain')
    assert.equal(mapped.organization, 'City Medical Center')
    assert.equal(mapped.organizationName, 'City Medical Center')
    assert.equal(mapped.organizationId, 'org-7')
    assert.equal(typeof mapped.organization, 'string')
    assert.equal(mapped.radiologist, 'Sarah Chen')
    assert.equal(mapped.imageCount, 86)
    assert.equal(mapped.referringPhysician, 'Dr. Priya Shah')
    assert.equal(mapped.clinicalHistory, 'Headache for two weeks')
    assert.equal(mapped.billingStatus, 'Pending')
    assert.equal(mapped.compliance, 'Under Review')
    assert.equal(mapped.tat, 'On Time')
  })

  it('does not invent an accession, image count, or referring physician', () => {
    const mapped = mapApiStudyToStudy({ id: 'study-9', modality: 'CT' }) as {
      accession: string
      imageCount?: number
      referringPhysician?: string
      organization: unknown
    }
    const again = mapApiStudyToStudy({ id: 'study-9', modality: 'CT' }) as {
      accession: string
      imageCount?: number
    }

    assert.equal(mapped.accession, '')
    assert.equal(mapped.accession, again.accession)
    assert.equal(mapped.imageCount, undefined)
    assert.equal(again.imageCount, undefined)
    assert.equal(mapped.referringPhysician, undefined)
    assert.equal(mapped.organization, '')
    assert.equal(typeof mapped.organization, 'string')
  })

  it('reads a name object and an organization string on a second pass', () => {
    const once = mapApiStudyToStudy(convertKeysSnakeToCamel(rawStudy))
    const twice = mapApiStudyToStudy(once)

    assert.deepEqual(twice.patientName, { first: 'Maria Elena', last: 'Garcia' })
    assert.equal(twice.organization, 'City Medical Center')
    assert.equal(twice.accession, 'ACC-10042')
    assert.equal(twice.imageCount, 86)
    assert.equal(twice.status, 'Completed')
  })
})

describe('study record helpers', () => {
  it('splits a string name and joins it back for display', () => {
    assert.deepEqual(patientNameFrom('Ada Lovelace'), { first: 'Ada', last: 'Lovelace' })
    assert.equal(formatPatientName({ firstName: 'Ada', lastName: 'Lovelace' }), 'Ada Lovelace')
    assert.equal(formatPatientName({ patientName: 'Single' }), 'Single')
  })

  it('uses a facility name instead of an organization object', () => {
    assert.equal(organizationNameFrom({ organization: { name: 'County Hospital' } }), 'County Hospital')
    assert.equal(organizationNameFrom({ organization_name: 'County Hospital' }), 'County Hospital')
    assert.equal(organizationNameFrom('NYC-001'), 'NYC-001')
  })

  it('counts images from a number or a list, including zero', () => {
    assert.equal(imageCountFrom({ image_count: 0 }), 0)
    assert.equal(imageCountFrom({ images: ['a', 'b', 'c'] }), 3)
    assert.equal(imageCountFrom({ modality: 'CT' }), undefined)
  })

  it('formats a date of birth and age without moving the calendar day', () => {
    const today = new Date(2026, 0, 15)
    assert.equal(formatDateOfBirth('1980-01-15'), 'Jan 15, 1980')
    assert.equal(formatAge('1980-01-15', today), '46 years')
    assert.equal(formatAge('1980-01-16', today), '45 years')
    assert.equal(formatAge('2025-01-15', today), '1 year')
  })
})
