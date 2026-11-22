import test from 'node:test'
import assert from 'node:assert/strict'
import { createRecallDraft, createRecallManager } from '../src/features/messages/messageRecall.js'
import { createThreadReader } from '../src/features/messages/threadReader.js'
import { createMessageService } from '../src/features/messages/messageService.js'

const row = id => ({ message_id: id, sender_id: 'u', content: `private ${id}`, attachments: [{ attachment_id: 'file' }], created_at: '2026-11-05T00:00:00Z', is_deleted: false })
const gate = () => { let resolve; const promise = new Promise(done => { resolve = done }); return { resolve, promise } }
test('unknown recall result locks repeats and reconciles a committed tombstone', async () => {
  const draft = createRecallDraft(); let writes = 0
  const manager = createRecallManager({ recall: async () => { writes++; throw new Error('lost response') }, recalled: async () => ['m'] }, 'c', 'm', draft)
  assert.equal(await manager.recall(), false); assert.equal(draft.getSnapshot().pending, true)
  await manager.recall(); assert.equal(writes, 1)
  assert.equal(await manager.check(), true); assert.equal(draft.getSnapshot().pending, false)
})
test('check not recalled permits an idempotent retry; a known rejection keeps action available', async () => {
  const draft = createRecallDraft(); draft.set({ pending: true })
  const manager = createRecallManager({ recalled: async () => [], recall: async () => { throw { status: 403, message: 'denied' } } }, 'c', 'm', draft)
  assert.equal(await manager.check(), false); assert.equal(draft.getSnapshot().pending, false)
  await manager.recall(); assert.equal(draft.getSnapshot().error, 'denied'); assert.equal(draft.getSnapshot().pending, false)
})
test('disposal ignores a late mutation and retains pending state for next mount', async () => {
  const wait = gate(), draft = createRecallDraft()
  const manager = createRecallManager({ recall: () => wait.promise }, 'c', 'm', draft)
  const work = manager.recall(); manager.dispose(); wait.resolve({ is_deleted: true })
  assert.equal(await work, false); assert.equal(draft.getSnapshot().pending, true); assert.equal(draft.getSnapshot().busy, false)
})
test('old-page response and late send confirmation cannot resurrect a recalled row', async () => {
  const wait = gate()
  const service = { detail: async () => ({}), history: async (id, cursor) => cursor ? wait.promise : { items: [row('m')], next: 'older' }, newer: async () => ({ items: [], after: 'm', more: false }) }
  const reader = createThreadReader(service, 'c'); await reader.start(); await reader.sync()
  const more = reader.more(); await Promise.resolve(); reader.mergeRecalled(['m', 'old'])
  wait.resolve({ items: [row('old'), row('m')], next: null }); await more
  reader.mergeConfirmed(row('m'))
  assert.equal(reader.getSnapshot().items.length, 2)
  for (const item of reader.getSnapshot().items) { assert.equal(item.content, null); assert.deepEqual(item.attachments, []); assert.equal(item.is_deleted, true) }
  reader.dispose()
})
test('resume reconciles every loaded old ID in bounded batches without dropping pages/cursor', async () => {
  let deleted = [], calls = []
  const items = Array.from({ length: 65 }, (_, index) => row(`m${index}`))
  const reader = createThreadReader({ detail: async () => ({}), history: async () => ({ items, next: 'older' }),
    newer: async () => ({ items: [], after: 'm64', more: false }), recalled: async (id, ids) => { calls.push(ids); return ids.filter(key => deleted.includes(key)) } }, 'c')
  await reader.start(); await reader.sync(); calls = []; deleted = ['m0', 'm60']; await reader.sync()
  assert.deepEqual(calls.map(ids => ids.length), [50, 15])
  assert.equal(reader.getSnapshot().items.length, 65); assert.equal(reader.getSnapshot().next, 'older')
  assert.equal(reader.getSnapshot().items[0].content, null); assert.equal(reader.getSnapshot().items[60].content, null)
  reader.dispose()
})
test('readable recall reconciliation precedes blocked forward sync', async () => {
  const reader = createThreadReader({ detail: async () => ({}), history: async () => ({ items: [row('m')], next: null }),
    recalled: async () => ['m'], newer: async () => { throw { status: 403 } } }, 'c')
  await reader.start(); await reader.sync()
  assert.equal(reader.getSnapshot().items[0].is_deleted, true); assert.equal(reader.getSnapshot().status, 'ready')
  reader.dispose()
})
test('recall DTO scoping and subset validation reject a mismatched server response', async () => {
  const service = createMessageService({ request: async () => ({ data: { conversation_id: 'foreign', message_id: 'm', is_deleted: true } }) })
  await assert.rejects(service.recall('c', 'm'), error => error.code === 'INVALID_RESPONSE')
  const read = createMessageService({ request: async () => ({ data: ['foreign'] }) })
  await assert.rejects(read.recalled('c', ['m']), error => error.code === 'INVALID_RESPONSE')
})
test('a matching recalled send acknowledgement settles safely without exposing its original payload', async () => {
  const data = { ...row('m'), conversation_id: 'c', client_message_id: 'key', type: 'TEXT', is_deleted: true, content: null, attachments: [] }
  const service = createMessageService({ request: async () => ({ data }) })
  assert.equal((await service.lookup('c', 'u', { key: 'key', content: 'original' })).is_deleted, true)
  data.content = 'leak'
  await assert.rejects(service.lookup('c', 'u', { key: 'key', content: 'original' }), error => error.code === 'INVALID_RESPONSE')
})
