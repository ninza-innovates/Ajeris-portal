import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { activityDetail, activityHeadline, activityWhen } from './recent-activity'

const now = new Date('2026-12-16T15:00:00.000Z')

describe('activityHeadline', () => {
  it('uses the action from an ActivityItem', () => {
    assert.equal(
      activityHeadline({ action: 'Study assigned', description: 'STAT chest X-ray' }),
      'Study assigned'
    )
  })

  it('falls back to message, then title', () => {
    assert.equal(activityHeadline({ message: '  New user  ' }), 'New user')
    assert.equal(activityHeadline({ title: 'Invoice paid' }), 'Invoice paid')
  })

  it('does not render a blank headline when the payload has no label', () => {
    assert.equal(activityHeadline({}), 'Activity')
    assert.equal(activityHeadline({ action: '   ', message: '' }), 'Activity')
    assert.equal(activityHeadline(null), 'Activity')
  })
})

describe('activityDetail', () => {
  it('prefers the description string', () => {
    assert.equal(
      activityDetail({ description: 'Assigned to Dr. Lee', details: 'ignored' }),
      'Assigned to Dr. Lee'
    )
  })

  it('uses a string details field when description is missing', () => {
    assert.equal(activityDetail({ details: 'HL7 connection failed' }), 'HL7 connection failed')
  })

  it('does not turn an object details payload into a React child', () => {
    assert.equal(
      activityDetail({ details: { studyId: 'S-1', reason: 'STAT' } }),
      ''
    )
    assert.equal(
      activityDetail({
        description: 'Flagged for review',
        details: { studyId: 'S-1' },
      }),
      'Flagged for review'
    )
  })
})

describe('activityWhen', () => {
  it('formats a valid timestamp relative to now', () => {
    assert.equal(
      activityWhen({ timestamp: '2026-12-16T14:00:00.000Z' }, now),
      'about 1 hour ago'
    )
  })

  it('keeps a preformatted time when the timestamp cannot be parsed', () => {
    assert.equal(
      activityWhen({ timestamp: 'not-a-date', time: '5 minutes ago' }, now),
      '5 minutes ago'
    )
  })

  it('does not throw when the timestamp is missing or invalid', () => {
    assert.equal(activityWhen({ timestamp: 'not-a-date' }, now), 'Recently')
    assert.equal(activityWhen({}, now), 'Recently')
    assert.equal(activityWhen({ timestamp: null, time: '   ' }, now), 'Recently')
  })
})
