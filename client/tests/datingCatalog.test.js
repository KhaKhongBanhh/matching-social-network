import test from 'node:test'
import assert from 'node:assert/strict'
import { addDatingFields, parseDatingCatalog } from '../src/features/dating/datingCatalog.js'

const fixture = {
  taxonomy_version: 1,
  max_interest_tags: 5,
  goals: [{ id: 'long_term', label: 'Mối quan hệ lâu dài' }],
  interest_groups: [
    { id: 'leisure', label: 'Thư giãn', tags: [
      { id: 'read', label: 'Đọc sách' }, { id: 'music', label: 'Nghe nhạc' }, { id: 'films', label: 'Xem phim' },
    ] },
    { id: 'sports', label: 'Thể thao', tags: [{ id: 'run', label: 'Chạy bộ' }, { id: 'swim', label: 'Bơi lội' }] },
  ],
}

test('dating catalog resolves stable goal and tag IDs to their Vietnamese labels', () => {
  const catalog = parseDatingCatalog(fixture)
  assert.equal(catalog.goalsById.get('long_term'), 'Mối quan hệ lâu dài')
  assert.equal(catalog.tagsById.get('read'), 'Đọc sách')
  assert.equal(catalog.tagsById.get('Đọc sách'), undefined)
  assert.equal(catalog.max_interest_tags, 5)
})

test('dating catalog rejects duplicate IDs across groups and invalid versions or limits', () => {
  const duplicateGroup = { ...fixture.interest_groups[1],
    tags: [fixture.interest_groups[0].tags[0], ...fixture.interest_groups[1].tags] }
  for (const catalog of [
    { ...fixture, taxonomy_version: null },
    { ...fixture, max_interest_tags: 0 },
    { ...fixture, interest_groups: [fixture.interest_groups[0], duplicateGroup] },
    { ...fixture, goals: [{ id: 'open', label: '' }] },
  ]) assert.throws(() => parseDatingCatalog(catalog), { code: 'INVALID_RESPONSE' })
})

test('dating profile requests distinguish omitted fields from explicit clearing', () => {
  const body = new FormData()
  body.set('bio', 'Giới thiệu')
  addDatingFields(body, {})
  assert.deepEqual([...body.entries()], [['bio', 'Giới thiệu']])
  addDatingFields(body, { datingGoal: 'long_term', interestTags: ['read', 'swim'] })
  assert.equal(body.get('dating_goal'), 'long_term')
  assert.equal(body.get('interest_tags'), '["read","swim"]')
  addDatingFields(body, { datingGoal: '', interestTags: [] })
  assert.equal(body.get('dating_goal'), '')
  assert.equal(body.get('interest_tags'), '[]')
})
