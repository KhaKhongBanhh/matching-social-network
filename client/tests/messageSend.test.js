import test from 'node:test'
import assert from 'node:assert/strict'
import { createMessageDrafts } from '../src/features/messages/messageDrafts.js'
import { createMessageSender, validateText, shouldSendOnEnter } from '../src/features/messages/messageSender.js'
import { createMessageService } from '../src/features/messages/messageService.js'
import { createInboxReader } from '../src/features/messages/inboxReader.js'

const key = 'b56721f7-c239-436f-a901-7899d7f476e1'
const dto = { message_id: 'm', sender_id: 'u', conversation_id: 'c', client_message_id: key, type: 'TEXT', content: 'Chào', attachments: [], is_deleted: false, created_at: '2026-11-04T00:00:00Z' }
function setup(service) {
  const drafts = createMessageDrafts(), draft = drafts.forThread('u', 'c')
  draft.set({ content: '  Chào  ' })
  return { drafts, draft, sender: createMessageSender(service, 'c', 'u', draft, () => key) }
}
test('text validation counts Unicode and Enter ignores IME, modifiers and Shift', () => {
  assert.ok(validateText(' \n ')); assert.equal(validateText('😊'.repeat(5000)), null)
  assert.ok(validateText('😊'.repeat(5001)))
  assert.equal(shouldSendOnEnter({ key: 'Enter' }), true)
  for (const flags of [{ shiftKey: true }, { isComposing: true }, { nativeEvent: { isComposing: true } }, { keyCode: 229 }, { ctrlKey: true }]) {
    assert.equal(shouldSendOnEnter({ key: 'Enter', ...flags }), false)
  }
})
test('double submit is a single write, only confirmed text clears, newer input survives', async () => {
  let resolve, calls = 0
  const { draft, sender } = setup({ send: () => { calls++; return new Promise(done => { resolve = done }) } })
  const first = sender.send(); await sender.send(); assert.equal(calls, 1)
  assert.equal(draft.getSnapshot().content, '  Chào  ')
  draft.set({ content: 'Next message' }); resolve(dto)
  assert.deepEqual(await first, dto); assert.equal(draft.getSnapshot().content, 'Next message')
  assert.equal(draft.getSnapshot().pending, null)
})
test('lost response never auto-replays; lookup confirms the exact pending send', async () => {
  let writes = 0
  const { draft, sender } = setup({ send: async () => { writes++; throw new Error('offline') }, lookup: async () => dto })
  await sender.send(); assert.equal(draft.getSnapshot().phase, 'uncertain')
  await sender.send(); assert.equal(writes, 1)
  assert.deepEqual(await sender.check(), dto)
  assert.equal(draft.getSnapshot().content, ''); assert.equal(draft.getSnapshot().pending, null)
})
test('lookup null retains key and immutable payload for an explicit safe retry', async () => {
  const payloads = []
  const { sender, draft } = setup({ send: async (id, user, pending) => { payloads.push(pending); if (payloads.length === 1) throw new Error('lost'); return dto }, lookup: async () => null })
  await sender.send(); await sender.check(); assert.equal(draft.getSnapshot().phase, 'retryable')
  assert.deepEqual(await sender.send(), dto); assert.equal(payloads[0], payloads[1])
  assert.equal(draft.getSnapshot().content, '')
})
test('known rejection keeps editable draft; failed lookup keeps unresolved send locked', async () => {
  const { sender, draft } = setup({ send: async () => { throw Object.assign(new Error('blocked'), { status: 403 }) } })
  await sender.send(); assert.equal(draft.getSnapshot().pending, null); assert.equal(draft.getSnapshot().content, '  Chào  ')
  const failed = setup({ send: async () => { throw new Error('lost') }, lookup: async () => { throw new Error('offline') } })
  await failed.sender.send(); await failed.sender.check(); assert.equal(failed.draft.getSnapshot().phase, 'uncertain')
  assert.equal(failed.draft.getSnapshot().pending.key, key)
})
test('navigation aborts old send; late response cannot overwrite a remounted thread', async () => {
  let resolve, signal
  const { draft, sender } = setup({ send: (id, user, pending, s) => { signal = s; return new Promise(done => { resolve = done }) } })
  const old = sender.send(); sender.dispose(); assert.equal(signal.aborted, true)
  const next = createMessageSender({ lookup: async () => dto }, 'c', 'u', draft)
  assert.deepEqual(await next.check(), dto); draft.set({ content: 'New draft' })
  resolve(dto); assert.equal(await old, null); assert.equal(draft.getSnapshot().content, 'New draft')
})
test('drafts isolate users and threads, survive temporary auth errors, and clear on session end', async () => {
  let resolve
  const { drafts, draft, sender } = setup({ send: () => new Promise(done => { resolve = done }) })
  assert.equal(drafts.forThread('v', 'c').getSnapshot().content, '')
  assert.equal(drafts.forThread('u', 'other').getSnapshot().content, '')
  drafts.observeSession({ status: 'error' }); assert.equal(drafts.forThread('u', 'c'), draft)
  const task = sender.send(); drafts.observeSession({ status: 'signing-out' }); resolve(dto)
  assert.equal(await task, null); assert.equal(draft.getSnapshot().content, '')
  assert.notEqual(drafts.forThread('u', 'c'), draft)
})
test('service binds receipt to conversation, user, key and exact text', async () => {
  const calls = [], pending = { key, content: 'Chào' }
  const service = createMessageService({ request: async (path, options) => { calls.push({ path, options }); return { data: dto } } })
  await service.send('c', 'u', pending); await service.lookup('c', 'u', pending)
  assert.equal(calls[0].path, '/v1/conversations/c/messages')
  assert.deepEqual(calls[0].options.body, { content: 'Chào', client_message_id: key })
  assert.equal(calls[1].options.method, undefined)
  for (const change of [{ sender_id: 'other' }, { conversation_id: 'other' }, { client_message_id: 'wrong' }, { content: 'wrong' }]) {
    const invalid = createMessageService({ request: async () => ({ data: { ...dto, ...change } }) })
    await assert.rejects(invalid.send('c', 'u', pending), { code: 'INVALID_RESPONSE' })
  }
})
test('confirmed sends preserve loaded older history and its cursor without duplicates', async () => {
  const a = { ...dto, message_id: 'a', created_at: '2026-11-03T00:00:00Z' }
  const reader = createInboxReader(async cursor => cursor ? { items: [a], next: null } : { items: [dto], next: 'm' }, m => m.message_id, true)
  await reader.start(); reader.mergeConfirmed(dto); assert.equal(reader.getSnapshot().items.length, 1)
  assert.equal(reader.getSnapshot().next, 'm'); await reader.more()
  reader.mergeConfirmed({ ...dto, message_id: 'new' })
  assert.deepEqual(reader.getSnapshot().items.map(m => m.message_id), ['a', 'm', 'new'])
  reader.dispose()
})
