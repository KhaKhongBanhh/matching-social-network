import test from 'node:test'
import assert from 'node:assert/strict'
import { createManagementDraft, createGroupManager } from '../src/features/messages/groupManagement.js'
test('double rename is one write and confirmed result clears draft', async () => {
  const draft = createManagementDraft(); let resolve, calls = 0
  const manager = createGroupManager({ renameGroup: () => { calls++; return new Promise(done => { resolve = done }) } }, 'g', draft)
  const flight = manager.rename({ name: 'N' }); await manager.rename({ name: 'N' }); assert.equal(calls, 1)
  resolve({ name: 'N' }); assert.equal((await flight).detail.name, 'N'); assert.equal(draft.getSnapshot().pending, null)
})
test('lost response locks writes until explicit authorized read confirms current state', async () => {
  const draft = createManagementDraft(); let calls = 0
  const manager = createGroupManager({ renameGroup: async () => { calls++; throw new Error('lost') }, detail: async () => ({ name: 'N' }) }, 'g', draft)
  await manager.rename({ name: 'N' }); await manager.rename({ name: 'other' }); assert.equal(calls, 1)
  assert.ok(draft.getSnapshot().pending); assert.equal((await manager.check()).detail.name, 'N'); assert.equal(draft.getSnapshot().pending, null)
})
test('leave recovery sees revoked membership and navigates out without replay', async () => {
  const draft = createManagementDraft()
  const manager = createGroupManager({ leave: async () => { throw new Error('lost') }, detail: async () => { throw Object.assign(new Error('not found'), { status: 404 }) } }, 'g', draft)
  await manager.leave({}); assert.deepEqual(await manager.check(), { left: true })
})
test('known rejection unlocks, failed status read stays uncertain, late disposed reply is ignored', async () => {
  const draft = createManagementDraft()
  const rejected = createGroupManager({ leave: async () => { throw Object.assign(new Error('choose successor'), { status: 409 }) } }, 'g', draft)
  assert.deepEqual(await rejected.leave({}), { reload: true }); assert.equal(draft.getSnapshot().pending, null)
  let resolve
  const manager = createGroupManager({ leave: () => new Promise(done => { resolve = done }) }, 'g', draft)
  const flight = manager.leave({}); manager.dispose(); resolve({ left: true }); assert.equal(await flight, null); assert.ok(draft.getSnapshot().pending)
  const next = createGroupManager({ detail: async () => { throw new Error('offline') } }, 'g', draft)
  await next.check(); assert.ok(draft.getSnapshot().pending)
})

test('metadata refresh preserves loaded history and late rename cannot erase a newer name draft', async () => {
  const { createThreadReader } = await import('../src/features/messages/threadReader.js')
  let name = 'Old'
  const reader = createThreadReader({ history: async () => ({ items: [{ message_id: 'm' }], next: null }), detail: async () => ({ name }), newer: async () => ({ items: [], after: 'm', more: false }) }, 'g')
  await reader.start(); const items = reader.getSnapshot().items, version = reader.getSnapshot().version
  name = 'New'; await reader.refreshMetadata()
  assert.equal(reader.getSnapshot().detail.name, 'New'); assert.equal(reader.getSnapshot().items, items); assert.equal(reader.getSnapshot().version, version); reader.dispose()
  const draft = createManagementDraft(); let resolve
  const manager = createGroupManager({ renameGroup: () => new Promise(done => { resolve = done }) }, 'g', draft)
  const flight = manager.rename({ name: 'N' }); draft.set({ pending: null, name: 'New draft' }); resolve({ name: 'N' })
  assert.equal(await flight, null); assert.equal(draft.getSnapshot().name, 'New draft')
})
