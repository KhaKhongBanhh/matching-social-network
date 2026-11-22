import test from 'node:test'
import assert from 'node:assert/strict'
import { createEditDraft, createMessageEditor } from '../src/features/messages/messageEdit.js'
import { createThreadReader } from '../src/features/messages/threadReader.js'
import { createMessageService } from '../src/features/messages/messageService.js'

const row = (id = 'm', version = 0, content = 'Original') => ({ message_id: id, sender_id: 'u', conversation_id: 'c',
  client_message_id: 'key', created_at: '2026-11-06T00:00:00Z', type: 'TEXT', is_deleted: false, content, attachments: [],
  edit_version: version, edited_at: version ? '2026-11-06T00:01:00Z' : null })
const gate = () => { let resolve; const promise = new Promise(done => { resolve = done }); return { resolve, promise } }
const draftWith = (content = 'Draft') => { const draft = createEditDraft(); draft.begin(row()); draft.set({ content }); return draft }

test('unmodified, empty and over-limit text never writes', async () => {
  const draft = draftWith('Original'); let writes = 0
  const editor = createMessageEditor({ edit: async () => { writes++ } }, 'c', 'm', draft)
  for (const content of ['  Original ', '  ', '😊'.repeat(5001)]) { draft.set({ content }); assert.equal(await editor.save(), null) }
  assert.equal(writes, 0)
})
test('a lost response preserves the draft and blocks replay until GET confirms', async () => {
  const draft = draftWith(), wait = gate(); let writes = 0
  const editor = createMessageEditor({ edit: async () => { writes++; await wait.promise; throw new Error('lost') }, states: async () => [row('m', 1, 'Draft')] }, 'c', 'm', draft)
  const saving = editor.save(); await editor.save(); wait.resolve(); await saving; await editor.save()
  assert.equal(writes, 1); assert.equal(draft.getSnapshot().content, 'Draft'); assert.ok(draft.getSnapshot().pending)
  assert.equal((await editor.check()).done, true); assert.equal(draft.getSnapshot().pending, null)
})
test('a version conflict returns the newer row and keeps the typed draft until explicit rebase', async () => {
  const draft = draftWith(), newer = row('m', 1, 'Other device'); let body
  const editor = createMessageEditor({ edit: async (id, key, payload) => { body = payload; if (!payload.expected_version) throw { status: 409 }; return row('m', 2, payload.content) },
    states: async () => [newer] }, 'c', 'm', draft)
  const conflict = await editor.save(); assert.equal(conflict.done, false); assert.equal(conflict.row, newer)
  assert.equal(draft.getSnapshot().content, 'Draft'); assert.equal(draft.getSnapshot().base.version, 0)
  draft.begin(newer, true); assert.equal((await editor.save()).row.edit_version, 2)
  assert.deepEqual(body, { content: 'Draft', expected_version: 1 })
})
test('unmount ignores a late acknowledgement and preserves pending for the next mount', async () => {
  const draft = draftWith(), wait = gate(), editor = createMessageEditor({ edit: () => wait.promise }, 'c', 'm', draft)
  const saving = editor.save(); editor.dispose(); wait.resolve(row('m', 1, 'Draft'))
  assert.equal(await saving, null); assert.equal(draft.getSnapshot().content, 'Draft'); assert.ok(draft.getSnapshot().pending)
})
test('checking a recalled message settles the draft without replaying an edit', async () => {
  const draft = draftWith(); draft.set({ pending: { expected_version: 0, content: 'Draft' } })
  const editor = createMessageEditor({ states: async () => [{ ...row(), is_deleted: true, content: null }] }, 'c', 'm', draft)
  const result = await editor.check(); assert.equal(result.row.is_deleted, true); assert.equal(result.done, true)
  assert.equal(draft.getSnapshot().content, null)
})
test('loaded-state sync applies edits across old pages without moving the forward cursor', async () => {
  const items = Array.from({ length: 65 }, (_, index) => row(`m${index}`)), calls = []
  let changes = []
  const reader = createThreadReader({ detail: async () => ({}), history: async () => ({ items, next: 'older' }),
    newer: async (id, after) => ({ items: [], after, more: false }), states: async (id, ids, signal, versions) => {
      calls.push([ids.length, versions]); return changes.filter(item => ids.includes(item.message_id) && item.edit_version > versions[ids.indexOf(item.message_id)])
    } }, 'c')
  await reader.start(); await reader.sync(); calls.length = 0
  changes = [row('m0', 1, 'Old edited'), row('m60', 2, 'Recent edited')]; await reader.sync()
  assert.deepEqual(calls.map(([length]) => length), [50, 15]); assert.equal(reader.getSnapshot().items[0].content, 'Old edited')
  assert.equal(reader.getSnapshot().items[60].content, 'Recent edited'); assert.equal(reader.getSnapshot().next, 'older')
  assert.equal(reader.getSnapshot().incomingTotal, 0); reader.dispose()
})
test('late history/send reads cannot regress revisions or bring back recalled content', async () => {
  const wait = gate()
  const reader = createThreadReader({ detail: async () => ({}), history: async (id, cursor) => cursor ? wait.promise : { items: [row()], next: 'older' },
    newer: async (id, after) => ({ items: [], after, more: false }) }, 'c')
  await reader.start(); await reader.sync(); const older = reader.more(); await Promise.resolve()
  reader.mergeEdited(row('old', 2, 'Latest')); reader.mergeConfirmed(row('m', 2, 'Latest ACK'))
  assert.equal(reader.getSnapshot().items[0].content, 'Latest ACK')
  wait.resolve({ items: [row('old', 1, 'Stale')], next: null }); await older
  assert.equal(reader.getSnapshot().items[0].content, 'Latest')
  reader.mergeRecalled(['old']); reader.mergeEdited(row('old', 3, 'Late edit'))
  assert.equal(reader.getSnapshot().items[0].content, null); assert.equal(reader.getSnapshot().items[0].is_deleted, true)
  reader.dispose()
})
test('valid edited send lookup settles original key, while a foreign revision is rejected', async () => {
  let data = row('m', 1, 'Edited after send')
  const service = createMessageService({ request: async () => ({ data }) })
  assert.equal((await service.lookup('c', 'u', { key: 'key', content: 'Original' })).edit_version, 1)
  data = { ...data, conversation_id: 'foreign' }
  await assert.rejects(service.lookup('c', 'u', { key: 'key', content: 'Original' }), error => error.code === 'INVALID_RESPONSE')
  await assert.rejects(service.edit('c', 'm', { content: data.content, expected_version: 0 }), error => error.code === 'INVALID_RESPONSE')
})
test('delta read rejects foreign IDs and unchanged versions', async () => {
  let data = [row('foreign', 1)]
  const service = createMessageService({ request: async () => ({ data }) })
  await assert.rejects(service.states('c', ['m'], undefined, [0]), error => error.code === 'INVALID_RESPONSE')
  data = [row('m', 1)]; await assert.rejects(service.states('c', ['m'], undefined, [1]), error => error.code === 'INVALID_RESPONSE')
})
