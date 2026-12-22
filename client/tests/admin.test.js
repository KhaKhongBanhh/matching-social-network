import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionBody, link, stamp, sections, permissions } from '../src/features/admin/config.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'

const reason = 'Đã đối chiếu hồ sơ'
const values = (action = '', expiresAt = '') => new URLSearchParams({ reason: '  ' + reason + ' ', action, expiresAt })

test('Report review and sanctions use separate permissions', () => {
  assert.equal(sections.reports[1], 'REPORT_REVIEW')
  assert.equal(sections.appeals[1], 'REPORT_REVIEW')
  assert.ok(Object.values(permissions).every(p => p !== 'REPORT_REVIEW'))
  assert.equal(permissions.SUSPEND, sections['dating-profiles'][1])
  assert.equal(permissions.REMOVE, sections.comments[1])
})

test('Only resolution includes the selected sanction', () => {
  for (const status of ['DISMISSED', 'APPROVED', 'REJECTED']) {
    assert.deepEqual(decisionBody(status, values('LOCK', '2030-02-01T00:30')), { status, reason })
  }
  assert.deepEqual(decisionBody('RESOLVED', values()), { status: 'RESOLVED', reason })
  assert.deepEqual(decisionBody('RESOLVED', values('WARN', '2030-02-01T00:30')), { status: 'RESOLVED', reason, action: 'WARN' })
  assert.deepEqual(decisionBody('reverse', values('LOCK')), { reason })
})

test('Local expiry is interpreted in Vietnam, including across UTC midnight', () => {
  const expiresAt = '2030-01-31T17:30:00.000Z'
  assert.deepEqual(decisionBody('LOCK', values('', '2030-02-01T00:30')), { reason, expiresAt })
  assert.deepEqual(decisionBody('RESOLVED', values('SUSPEND', '2030-02-01T00:30:00')),
    { status: 'RESOLVED', action: 'SUSPEND', reason, expiresAt })
  assert.deepEqual(decisionBody('SUSPEND', values()), { reason })
  assert.match(stamp(expiresAt), /01\/02\/2030/)
})

test('Personal return paths and admin record identifiers are scoped', () => {
  assert.equal(safeReturnTo('/safety?tab=appeals/actions'), '/safety?tab=appeals/actions')
  assert.equal(safeReturnTo('//host/safety'), '/feed')
  assert.equal(link('reports', 'a?b#c'), 'admin/reports/a%3Fb%23c')
})
