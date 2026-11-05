import test from 'node:test'
import assert from 'node:assert/strict'
import { createReadStatusReader } from '../src/features/messages/readStatusReader.js'
import { createMessageService } from '../src/features/messages/messageService.js'
const turn = () => new Promise(resolve => setImmediate(resolve))
test('receipt loads are batched at fifty and duplicate ids collapse', async () => {
  const calls = [], reader = createReadStatusReader({ readStatus: async (_, ids) => {
    calls.push(ids); return ids.map(message_id => ({ message_id, count: 0, readers: [] }))
  } }, 'c')
  reader.activate(); reader.setIds([...Array.from({ length: 73 }, (_, index) => String(index)), '0'])
  await turn(); assert.deepEqual(calls.map(ids => ids.length), [50, 23]); assert.equal(Object.keys(reader.getSnapshot().items).length, 73)
  reader.dispose()
})
test('late reply cannot restore old ids or data after disposal', async () => {
  let resolve
  const reader = createReadStatusReader({ readStatus: () => new Promise(done => { resolve = done }) }, 'c')
  reader.activate(); reader.setIds(['old']); const first = resolve
  reader.setIds(['new']); resolve([{ message_id: 'new', count: 1, readers: [] }]); await turn()
  first([{ message_id: 'old', count: 9, readers: [] }]); await turn()
  assert.equal(reader.getSnapshot().items.old, undefined)
  reader.refresh(); reader.dispose(); resolve([{ message_id: 'new', count: 8, readers: [] }]); await turn()
  assert.equal(reader.getSnapshot().items.new.count, 1)
})
test('invalidation during load triggers catch-up; failure hides stale read status', async () => {
  let resolve, calls = 0
  const reader = createReadStatusReader({ readStatus: () => { calls++; return new Promise(done => { resolve = done }) } }, 'c')
  reader.activate(); reader.setIds(['m']); reader.refresh(); resolve([{ message_id: 'm', count: 0 }]); await turn()
  assert.equal(calls, 2); resolve([{ message_id: 'm', count: 1 }]); await turn(); assert.equal(reader.getSnapshot().items.m.count, 1)
  reader.dispose()
  const failed = createReadStatusReader({ readStatus: async () => { throw new Error('forbidden') } }, 'c')
  failed.activate(); failed.setIds(['m']); await turn(); assert.deepEqual(failed.getSnapshot().items, {}); assert.ok(failed.getSnapshot().error); failed.dispose()
})
test('service rejects malformed, duplicated, foreign and inconsistent receipt DTOs', async () => {
  let data = [{ message_id: 'm', count: 1, readers: [{ user_id: 'u', full_name: 'Bạn' }] }]
  const service = createMessageService({ request: async () => ({ data }) })
  assert.equal((await service.readStatus('c', ['m']))[0].count, 1)
  for (const invalid of [[data[0], data[0]], [{ ...data[0], message_id: 'other' }], [{ ...data[0], count: 2 }], [{ ...data[0], count: -1 }]]) {
    data = invalid; await assert.rejects(service.readStatus('c', ['m']))
  }
})
