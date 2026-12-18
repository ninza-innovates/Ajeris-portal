import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mapApiUserToUser } from './response-mappers'
import { convertKeysSnakeToCamel } from './utils/case-converter'

const rawUser = {
  id: 42,
  email: 'jane@cityhospital.com',
  first_name: 'Jane',
  last_name: 'Doe',
  role: 'RAD',
  status: 'active',
  organization_name: 'City Hospital',
  organization_id: 'org-9',
  phone: '555-0100',
  email_verified: true,
  two_factor_enabled: false,
  last_login: '2026-03-01T18:00:00.000Z',
  created_at: '2024-01-15T00:00:00.000Z',
  updated_at: '2026-03-02T00:00:00.000Z',
}

describe('mapApiUserToUser', () => {
  it('keeps name, organization, and status after snake_case keys are converted', () => {
    const mapped = mapApiUserToUser(convertKeysSnakeToCamel(rawUser))

    assert.equal(mapped.id, '42')
    assert.equal(mapped.email, 'jane@cityhospital.com')
    assert.equal(mapped.name, 'Jane Doe')
    assert.equal(mapped.role, 'RAD')
    assert.equal(mapped.status, 'Active')
    assert.equal(mapped.organization, 'City Hospital')
    assert.equal(mapped.organizationId, 'org-9')
    assert.equal(mapped.phone, '555-0100')
    assert.equal(mapped.emailVerified, true)
    assert.equal(mapped.twoFactorEnabled, false)
    assert.equal(mapped.lastLogin, '2026-03-01T18:00:00.000Z')
    assert.equal(mapped.lastActive, '2026-03-01T18:00:00.000Z')
    assert.equal(mapped.createdAt, '2024-01-15T00:00:00.000Z')
    assert.equal(mapped.updatedAt, '2026-03-02T00:00:00.000Z')
    assert.equal(String(mapped.name).includes('undefined'), false)
  })

  it('reads a nested organization and does not invent a name from missing parts', () => {
    const mapped = mapApiUserToUser({
      id: 'user-2',
      email: 'pat@example.com',
      firstName: 'Pat',
      status: 'suspended',
      organization: { id: 'org-2', name: 'Rural Clinic' },
    })

    assert.equal(mapped.name, 'Pat')
    assert.equal(mapped.organization, 'Rural Clinic')
    assert.equal(mapped.organizationId, 'org-2')
    assert.equal(mapped.status, 'Suspended')
    assert.equal(mapped.name.includes('undefined'), false)
  })

  it('maps verification and active flags onto the labels the users table checks', () => {
    assert.equal(
      mapApiUserToUser({ id: '1', email: 'a@example.com', status: 'pending_verification' }).status,
      'Pending'
    )
    assert.equal(
      mapApiUserToUser({ id: '2', email: 'b@example.com', isActive: true }).status,
      'Active'
    )
    assert.equal(
      mapApiUserToUser({ id: '3', email: 'c@example.com', is_active: false }).status,
      'Inactive'
    )
    assert.equal(
      mapApiUserToUser({ id: '4', email: 'd@example.com' }).status,
      'Inactive'
    )
  })

  it('does not rewrite a mapped user or a stats payload', () => {
    const once = mapApiUserToUser(convertKeysSnakeToCamel(rawUser))
    const twice = mapApiUserToUser(once)

    assert.equal(twice.name, 'Jane Doe')
    assert.equal(twice.status, 'Active')
    assert.equal(twice.organization, 'City Hospital')
    assert.equal(twice.organizationId, 'org-9')
    assert.equal(twice.emailVerified, true)
    assert.equal(twice.twoFactorEnabled, false)

    const stats = {
      totalUsers: 247,
      activeUsers: 180,
      radiologists: 40,
      healthcareStaff: 70,
      awaitingVerification: 5,
      loggedInLast30Days: 198,
      verifiedRadiologists: 38,
    }
    assert.equal(mapApiUserToUser(stats), stats)

    const activity = { id: 'act-1', action: 'Signed in', timestamp: '2026-04-01T00:00:00.000Z' }
    assert.equal(mapApiUserToUser(activity), activity)
    assert.equal(mapApiUserToUser(null), null)
  })
})
