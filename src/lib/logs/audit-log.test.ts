import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  auditLogLevel,
  auditLogMatches,
  errorShareOfTotal,
  formatAuditTimestamp,
} from './audit-log'

describe('auditLogLevel', () => {
  it('treats failed and error actions as errors, ahead of milder words', () => {
    assert.equal(auditLogLevel('Login failed'), 'ERROR')
    assert.equal(auditLogLevel('failed debug dump'), 'ERROR')
    assert.equal(auditLogLevel('HL7 error'), 'ERROR')
  })

  it('treats warnings and attempts as warnings', () => {
    assert.equal(auditLogLevel('Password attempt'), 'WARNING')
    assert.equal(auditLogLevel('Disk warning'), 'WARNING')
  })

  it('recognizes debug actions so the Debug filter can match', () => {
    assert.equal(auditLogLevel('Verbose debug trace'), 'DEBUG')
  })

  it('defaults missing or ordinary actions to info without throwing', () => {
    assert.equal(auditLogLevel('Study viewed'), 'INFO')
    assert.equal(auditLogLevel(undefined), 'INFO')
    assert.equal(auditLogLevel(null), 'INFO')
    assert.equal(auditLogLevel({ message: 'nope' }), 'INFO')
  })
})

describe('auditLogMatches', () => {
  const login = {
    action: 'Login failed',
    userName: 'Ada Lovelace',
    resource: 'auth',
  }

  it('matches a level filter and a search across action, user, or resource', () => {
    assert.equal(auditLogMatches(login, '', 'ERROR'), true)
    assert.equal(auditLogMatches(login, 'ada', 'all'), true)
    assert.equal(auditLogMatches(login, 'AUTH', 'ERROR'), true)
    assert.equal(auditLogMatches(login, 'ada', 'INFO'), false)
    assert.equal(auditLogMatches(login, 'missing', 'all'), false)
  })

  it('does not throw when a field is missing or not a string', () => {
    assert.equal(
      auditLogMatches({ action: 'Study viewed', userName: null, resource: 12 }, 'study', 'all'),
      true
    )
    assert.equal(auditLogMatches(null, '', 'all'), false)
    assert.equal(auditLogMatches(undefined, 'x', 'ERROR'), false)
  })

  it('ignores surrounding whitespace in the query', () => {
    assert.equal(auditLogMatches(login, '   ', 'all'), true)
    assert.equal(auditLogMatches(login, '  failed  ', 'ERROR'), true)
  })
})

describe('errorShareOfTotal', () => {
  it('reports the error share of the current list', () => {
    assert.equal(errorShareOfTotal(1, 4), '25.0% of total')
    assert.equal(errorShareOfTotal(0, 10), '0.0% of total')
  })

  it('does not produce NaN or Infinity when the list is empty', () => {
    assert.equal(errorShareOfTotal(0, 0), '0.0% of total')
    assert.equal(errorShareOfTotal(1, 0), '0.0% of total')
    assert.equal(errorShareOfTotal(Number.NaN, 3), '0.0% of total')
  })
})

describe('formatAuditTimestamp', () => {
  it('formats a parseable timestamp', () => {
    assert.equal(
      formatAuditTimestamp('2026-12-17T15:04:00.000Z', () => 'Dec 17, 2026'),
      'Dec 17, 2026'
    )
  })

  it('does not render Invalid Date when the timestamp is missing or unparseable', () => {
    assert.equal(formatAuditTimestamp(undefined), 'Unknown time')
    assert.equal(formatAuditTimestamp(''), 'Unknown time')
    assert.equal(formatAuditTimestamp('not-a-date'), 'Unknown time')
    assert.equal(formatAuditTimestamp(Number.NaN), 'Unknown time')
  })
})
