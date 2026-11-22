import test from 'node:test'
import assert from 'node:assert/strict'
import { createInboxReader } from '../src/features/messages/inboxReader.js'
import { createMessageService, messagePath } from '../src/features/messages/messageService.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'

test('valid thread deep link survives login, unsafe paths fall back to feed', () => {
  assert.equal(safeReturnTo(messagePath('test-thread')), '/messages/test-thread')
  for (const path of ['/messages/%2Fbad', '/messages/..', '//other/messages/a']) assert.equal(safeReturnTo(path), '/feed')
})

test('switching threads aborts A and ignores its late page even after B is ready', async () => {
  let resolve, signal
  const a = createInboxReader((cursor, controller) => { signal = controller; return new Promise(done => { resolve = done }) }, x => x)
  const b = createInboxReader(async () => ({ items: ['B'], next: null }), x => x)
  const old = a.start(); a.dispose(); await b.start(); resolve({ items: ['A'], next: null }); await old
  assert.equal(signal.aborted, true); assert.deepEqual(a.getSnapshot().items, []); assert.deepEqual(b.getSnapshot().items, ['B'])
})

test('older history prepends once, retries the same cursor, and removes content after lost access', async () => {
  let failed = false
  const reader = createInboxReader(async cursor => {
    if (!cursor) return { items: ['2', '3'], next: '2' }
    if (cursor === '1') throw Object.assign(new Error('lost access'), { status: 404 })
    if (!failed) { failed = true; throw new Error('offline') }
    return { items: ['1','2'], next: '1' }
  }, x => x, true)
  await reader.start(); await reader.more(); assert.ok(reader.getSnapshot().moreError)
  await reader.more(); assert.deepEqual(reader.getSnapshot().items, ['1','2','3']); assert.deepEqual(reader.getSnapshot().batch, ['1'])
  await reader.more(); assert.deepEqual(reader.getSnapshot().items, []); reader.dispose()
})

test('rejects cursor mismatch and partial receipt confirmations', async () => {
  const message = { message_id: 'a', sender_id: 'peer', attachments: [], created_at: '2026-11-04' }
  const service = createMessageService({ request: async path => path.endsWith('/read') ? { data: { message_ids: ['other'] } }
    : { data: [message], meta: { has_more: true, next_cursor: 'other' } } })
  await assert.rejects(service.history('id', null), { code: 'INVALID_RESPONSE' })
  await assert.rejects(service.acknowledge('id', ['a']), { code: 'INVALID_RESPONSE' })
})
