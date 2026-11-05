import test from 'node:test'
import assert from 'node:assert/strict'
import { createApiClient } from '../src/services/apiClient.js'
import { createMessageDrafts } from '../src/features/messages/messageDrafts.js'
import { createMessageSender } from '../src/features/messages/messageSender.js'
import { createMessageService } from '../src/features/messages/messageService.js'
import { validateAttachments } from '../src/features/messages/messageAttachments.js'
const file = new File(['image'], 'anh.png', { type: 'image/png' })
const key = 'b56721f7-c239-436f-a901-7899d7f476e1'
const dto = { message_id: 'm', sender_id: 'u', conversation_id: 'c', client_message_id: key,
  type: 'IMAGE', content: null, attachments: [{ attachment_id: 'a' }], is_deleted: false, created_at: '2026-11-05T00:00:00Z' }

test('attachment limits reject oversized, empty, unsupported and excessive files', () => {
  assert.equal(validateAttachments([file]), null)
  for (const files of [[{ type: 'image/png', size: 0 }], [{ type: 'image/png', size: 10485761 }],
    [{ type: 'text/html', size: 10 }], Array(6).fill(file)]) assert.ok(validateAttachments(files))
})
test('multipart send accepts empty caption and validates keyed response', async () => {
  const service = createMessageService({ request: async (path, options) => {
    assert.equal(path, '/v1/conversations/c/messages/media')
    assert.ok(options.body instanceof FormData)
    assert.equal(options.body.get('client_message_id'), key)
    assert.equal(options.body.get('files').name, 'anh.png')
    return { data: dto }
  } })
  assert.equal(await service.send('c', 'u', { key, content: '', files: [file] }), dto)
})
test('binary transport uses auth and still parses JSON error responses', async () => {
  let reject = false
  const transport = createApiClient({ getAccessToken: () => 'token', fetchImpl: async (_, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer token')
    return reject ? Response.json({ success: false, message: 'gone' }, { status: 404 }) : new Response('binary')
  } })
  assert.equal(await (await transport.request('/file', { auth: true, responseType: 'blob' })).text(), 'binary')
  reject = true
  await assert.rejects(transport.request('/file', { auth: true, responseType: 'blob' }), { status: 404 })
})
test('lost media response retains same files and key across manual retry', async () => {
  const drafts = createMessageDrafts(), draft = drafts.forThread('u', 'c'), calls = []
  draft.set({ files: [file] })
  const sender = createMessageSender({ send: async (_, __, pending) => {
    calls.push(pending)
    if (calls.length === 1) throw new Error('lost response')
    return dto
  }, lookup: async () => null }, 'c', 'u', draft, () => key)
  await sender.send(); await sender.send()
  assert.equal(calls.length, 1)
  assert.equal(draft.getSnapshot().files[0], file)
  await sender.check(); assert.equal(await sender.send(), dto)
  assert.equal(calls[0], calls[1]); assert.equal(calls[1].files[0], file)
  assert.deepEqual(draft.getSnapshot().files, [])
})
test('logout clears pending file references and late response cannot restore draft', async () => {
  const drafts = createMessageDrafts(), draft = drafts.forThread('u', 'c')
  draft.set({ files: [file] })
  let resolve
  const sender = createMessageSender({ send: () => new Promise(done => { resolve = done }) }, 'c', 'u', draft, () => key)
  const flight = sender.send()
  drafts.observeSession({ status: 'guest' })
  resolve(dto)
  assert.equal(await flight, null)
  assert.deepEqual(draft.getSnapshot().files, [])
})
test('known upload rejection preserves files for correction', async () => {
  const draft = createMessageDrafts().forThread('u', 'c')
  draft.set({ files: [file] })
  const sender = createMessageSender({ send: async () => { throw Object.assign(new Error('too large'), { status: 413 }) } }, 'c', 'u', draft)
  await sender.send()
  assert.equal(draft.getSnapshot().pending, null)
  assert.equal(draft.getSnapshot().files[0], file)
})
