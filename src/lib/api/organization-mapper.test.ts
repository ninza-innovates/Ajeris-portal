import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { Organization as PortalOrganization } from '@/types/organization'
import { mapApiOrganizationToOrganization } from './response-mappers'
import { convertKeysSnakeToCamel } from './utils/case-converter'

function mapOrganization(payload: unknown): PortalOrganization {
  return mapApiOrganizationToOrganization(payload) as PortalOrganization
}

const rawOrganization = {
  id: 12,
  name: 'City Medical Center',
  type: 'imaging_center',
  status: 'Suspended',
  address_line1: '123 Healthcare Blvd',
  city: 'New York',
  state: 'NY',
  zip_code: '10001',
  contact_name: 'Dr. Emily Rodriguez',
  email: 'admin@citymedical.com',
  phone: '(212) 555-0100',
  contract_status: 'Expired',
  contract_expiry: '2025-12-31',
  user_count: 45,
  study_count: 1247,
  monthly_volume: 350,
  billing_status: 'Overdue',
  outstanding_balance: 48250,
  created_at: '2023-01-15T00:00:00.000Z',
  updated_at: '2024-01-20T00:00:00.000Z',
  ae_title: 'CMC_PACS',
  datastore_id: 'datastore-nyc-001',
  hl7_interface_enabled: true,
  hl7_endpoint: '10.0.1.50',
  hl7_port: 2575,
  hl7_version: '2.5.1',
  pacs_system: 'GE Centricity',
  pacs_ae_title: 'CMC_PACS',
  onboarding_status: 'testing',
}

describe('mapApiOrganizationToOrganization', () => {
  it('keeps address, counts, and billing after snake_case keys are converted', () => {
    const mapped = mapOrganization(convertKeysSnakeToCamel(rawOrganization))

    assert.equal(mapped.id, '12')
    assert.equal(mapped.name, 'City Medical Center')
    assert.equal(mapped.type, 'Imaging Center')
    assert.equal(mapped.status, 'Suspended')
    assert.deepEqual(mapped.address, {
      street: '123 Healthcare Blvd',
      city: 'New York',
      state: 'NY',
      zip: '10001',
    })
    assert.deepEqual(mapped.contact, {
      name: 'Dr. Emily Rodriguez',
      email: 'admin@citymedical.com',
      phone: '(212) 555-0100',
    })
    assert.equal(mapped.contractStatus, 'Expired')
    assert.equal(mapped.contractExpiry, '2025-12-31')
    assert.equal(mapped.userCount, 45)
    assert.equal(mapped.studyCount, 1247)
    assert.equal(mapped.monthlyVolume, 350)
    assert.equal(mapped.billingStatus, 'Overdue')
    assert.equal(mapped.outstandingBalance, 48250)
    assert.equal(mapped.createdAt, '2023-01-15T00:00:00.000Z')
    assert.equal(mapped.lastActivity, '2024-01-20T00:00:00.000Z')
    assert.equal(mapped.aeTitle, 'CMC_PACS')
    assert.equal(mapped.datastoreId, 'datastore-nyc-001')
    assert.equal(mapped.hl7InterfaceEnabled, true)
    assert.equal(mapped.hl7Endpoint, '10.0.1.50')
    assert.equal(mapped.hl7Port, 2575)
    assert.equal(mapped.hl7Version, '2.5.1')
    assert.equal(mapped.pacsSystem, 'GE Centricity')
    assert.equal(mapped.pacsAETitle, 'CMC_PACS')
    assert.equal(mapped.onboardingStatus, 'testing')
  })

  it('still maps a raw snake_case payload', () => {
    const mapped = mapOrganization(rawOrganization)

    assert.equal(mapped.type, 'Imaging Center')
    assert.equal(mapped.address?.street, '123 Healthcare Blvd')
    assert.equal(mapped.userCount, 45)
    assert.equal(mapped.billingStatus, 'Overdue')
    assert.equal(mapped.contractStatus, 'Expired')
  })

  it('keeps a zero user count and a nested address on a second pass', () => {
    const once = mapOrganization({
      id: 'NYC-003',
      name: 'Quiet Clinic',
      type: 'Private Practice',
      status: 'pending',
      userCount: 0,
      studyCount: 0,
      outstandingBalance: 0,
      address: {
        street: '9 Oak St',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
      },
      contact: {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '512-555-0100',
      },
      contractStatus: 'None',
      billingStatus: 'Pending',
      hl7InterfaceEnabled: false,
      aeTitle: 'QUIET',
    })
    const twice = mapOrganization(once)

    assert.equal(once.userCount, 0)
    assert.equal(once.studyCount, 0)
    assert.equal(once.outstandingBalance, 0)
    assert.equal(once.status, 'Pending')
    assert.equal(once.type, 'Private Practice')
    assert.equal(once.hl7InterfaceEnabled, false)
    assert.deepEqual(twice, once)
  })
})
