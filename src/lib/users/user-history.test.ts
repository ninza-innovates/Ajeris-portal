import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  formatHistoryTimestamp,
  mapLoginHistoryEntry,
  mapUserActivityEntry,
  unwrapApiData,
  unwrapApiList,
  userActivityMatches,
} from './user-history'

describe('unwrapApiData', () => {
  it('reads the user out of the useUser envelope', () => {
    const user = { id: '42', name: 'Jane Doe', email: 'jane@cityhospital.com' }
    assert.deepEqual(unwrapApiData({ success: true, data: user }), user)
  })

  it('returns null when the envelope has no user', () => {
    assert.equal(unwrapApiData({ success: false, data: null }), null)
    assert.equal(unwrapApiData(null), null)
  })

  it('leaves an already unwrapped user alone', () => {
    const user = { id: '42', name: 'Jane Doe', email: 'jane@cityhospital.com' }
    assert.equal(unwrapApiData(user), user)
  })
})

describe('unwrapApiList', () => {
  it('reads rows from the activity envelope', () => {
    const rows = [{ id: 'act-1', action: 'Signed in' }]
    assert.deepEqual(unwrapApiList({ success: true, data: rows }), rows)
  })

  it('returns an empty list when the payload is missing', () => {
    assert.deepEqual(unwrapApiList(null), [])
    assert.deepEqual(unwrapApiList({ success: true, data: null }), [])
  })
})

describe('mapUserActivityEntry', () => {
  it('keeps action, details, and actor from a typical payload', () => {
    const mapped = mapUserActivityEntry({
      id: 'act-1',
      timestamp: '2026-04-01T12:00:00.000Z',
      action: 'Signed in',
      category: 'security',
      details: 'Chrome on macOS',
      ipAddress: '10.0.0.8',
      performedBy: 'Jane Doe',
    })

    assert.equal(mapped.id, 'act-1')
    assert.equal(mapped.action, 'Signed in')
    assert.equal(mapped.category, 'security')
    assert.equal(mapped.details, 'Chrome on macOS')
    assert.equal(mapped.ipAddress, '10.0.0.8')
    assert.equal(mapped.performedBy, 'Jane Doe')
    assert.equal(mapped.timestamp.includes('Invalid'), false)
  })

  it('does not crash or render an object when fields are missing', () => {
    const mapped = mapUserActivityEntry({
      details: { studyId: 'S-1' },
      timestamp: 'not-a-date',
    })

    assert.equal(mapped.action, 'Activity')
    assert.equal(mapped.details, '')
    assert.equal(mapped.category, 'account')
    assert.equal(mapped.timestamp, 'Unknown time')
  })
})

describe('userActivityMatches', () => {
  const row = { action: 'Password reset', details: 'Email sent' }

  it('matches action or details without throwing on a blank query', () => {
    assert.equal(userActivityMatches(row, ''), true)
    assert.equal(userActivityMatches(row, 'password'), true)
    assert.equal(userActivityMatches(row, 'email'), true)
    assert.equal(userActivityMatches(row, 'invoice'), false)
  })
})

describe('mapLoginHistoryEntry', () => {
  it('maps a successful login and a blocked attempt', () => {
    const success = mapLoginHistoryEntry({
      id: 'login-1',
      timestamp: '2026-04-01T12:00:00.000Z',
      success: true,
      ipAddress: '10.0.0.8',
      location: 'Austin',
      userAgent: 'Chrome',
    })
    assert.equal(success.status, 'success')
    assert.equal(success.ipAddress, '10.0.0.8')
    assert.equal(success.location, 'Austin')

    const blocked = mapLoginHistoryEntry({ blocked: true, timestamp: 'nope' })
    assert.equal(blocked.status, 'blocked')
    assert.equal(blocked.timestamp, 'Unknown time')
    assert.equal(blocked.ipAddress, 'Unknown')
  })
})

describe('formatHistoryTimestamp', () => {
  it('does not throw on missing or invalid values', () => {
    assert.equal(formatHistoryTimestamp(undefined), 'Unknown time')
    assert.equal(formatHistoryTimestamp(''), 'Unknown time')
    assert.equal(formatHistoryTimestamp('not-a-date'), 'Unknown time')
  })
})
