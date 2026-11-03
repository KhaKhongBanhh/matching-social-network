import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFeedStore } from '../src/features/feed/feedStore.js'
import { createPostEditDrafts, savePostEdit } from '../src/features/feed/postEditDrafts.js'
import { createPostService } from '../src/features/feed/postService.js'
import { buildPostEditForm, selectEditImages, validatePostEdit } from '../src/features/feed/postEditValidation.js'
import { ApiError } from '../src/services/apiClient.js'

const post = (id = 'a', changes = {}) => ({ post_id: id, user_id: 'u', content: id, visibility: 'PUBLIC',
  media: [{ media_id: 'm', url: '/uploads/a.png', type: 'IMAGE' }], comments_count: 1, ...changes })
const page = posts => ({ posts, hasNext: false, cursor: null })
const photo = (name = 'new.png') => new File(['png'], name, { type: 'image/png', lastModified: 1 })
const draft = (changes = {}) => ({ content: '', visibility: 'PUBLIC', existingMedia: post().media, removedIds: [], files: [], ...changes })
function deferred() { let resolve; let reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
async function started(overrides = {}) {
  const store = createFeedStore({ getFeed: async () => page([post(), post('b')]),
    updatePost: async (id, values) => post(id, { content: values.content }), deletePost: async id => ({ post_id: id }),
    getPost: async id => post(id), toggleLike: async () => ({}), ...overrides })
  await store.start(); return store
}

test('edit keeps existing media including VIDEO; removing all requires text or a new image', () => {
  assert.equal(validatePostEdit(draft()), null)
  assert.equal(validatePostEdit(draft({ existingMedia: [{ media_id: 'v', type: 'VIDEO' }] })), null)
  assert.match(validatePostEdit(draft({ removedIds: ['m'] })), /ít nhất/)
  assert.equal(validatePostEdit(draft({ removedIds: ['m'], files: [photo()] })), null)
  assert.match(validatePostEdit(draft({ removedIds: ['foreign'] })), /không hợp lệ/)
})
test('retained and new media share the limit, and invalid selection preserves files', () => {
  const values = draft({ existingMedia: Array.from({ length: 10 }, (_, i) => ({ media_id: `${i}` })) })
  const result = selectEditImages(values, [photo()])
  assert.match(result.error, /vượt quá 10/); assert.equal(result.files, values.files)
  assert.equal(selectEditImages({ ...values, removedIds: ['0'] }, [photo()]).error, null)
  assert.match(validatePostEdit(draft({ files: [new File(['x'], 'x.mp4', { type: 'video/mp4' })] })), /không phải ảnh/)
})
test('edit form sends only removal IDs and new uploads with trimmed Unicode content', () => {
  const form = buildPostEditForm(draft({ content: '  Chào 🌿  ', removedIds: ['m', 'm'], files: [photo()] }))
  assert.equal(form.get('content'), 'Chào 🌿'); assert.equal(form.get('remove_media_ids'), '["m"]')
  assert.equal(form.getAll('media').length, 1)
  assert.equal(validatePostEdit(draft({ content: '🌿'.repeat(10000) })), null)
  assert.match(validatePostEdit(draft({ content: '🌿'.repeat(10001) })), /10.000/)
})
test('edit drafts isolate users/posts, survive temporary auth failure and clear on logout', () => {
  const registry = createPostEditDrafts()
  const a = registry.forPost('u', post()); a.set({ content: 'draft', files: [photo()] })
  assert.equal(registry.forPost('u', post('b')).getSnapshot().content, 'b')
  assert.equal(registry.forPost('other', post()).getSnapshot().content, 'a')
  registry.observeSession({ status: 'error' }); assert.equal(a.getSnapshot().content, 'draft')
  registry.reloadIfPresent('u', post('a', { content: 'saved' }))
  assert.equal(a.getSnapshot().content, 'saved'); assert.deepEqual(a.getSnapshot().files, [])
  registry.discard('u', 'a'); assert.equal(registry.forPost('u', post()).getSnapshot().content, 'a')
  registry.observeSession({ status: 'signing-out' }); assert.equal(a.getSnapshot().content, '')
})
test('double edit shares one write; conflicting delete/like is blocked', async () => {
  const gate = deferred(); let writes = 0; let likes = 0
  const store = await started({ updatePost: async () => { writes++; return gate.promise }, toggleLike: async () => { likes++ } })
  const first = store.editPost('a', draft()); assert.equal(first, store.editPost('a', draft()))
  await assert.rejects(store.deletePost('a'), { code: 'BUSY' }); await store.toggleLike('a')
  assert.equal(writes, 1); assert.equal(likes, 0)
  gate.resolve(post('a', { content: 'edited' })); await first
  assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['a', 'b'])
  assert.equal(store.getSnapshot().posts[0].content, 'edited')
})
test('an upload interrupted by navigation retains its draft and requires explicit reload on reopening', async () => {
  const registry = createPostEditDrafts(); const editor = registry.forPost('u', post())
  editor.set({ content: 'unsent or saved?', files: [photo()] })
  await assert.rejects(savePostEdit(editor, async () => { throw new DOMException('left', 'AbortError') }))
  const reopened = registry.forPost('u', post())
  assert.equal(reopened.getSnapshot().needsCheck, true); assert.equal(reopened.getSnapshot().files.length, 1)
  registry.reloadIfPresent('u', post('a', { content: 'server version' }))
  assert.equal(reopened.getSnapshot().needsCheck, false); assert.equal(reopened.getSnapshot().files.length, 0)
  await assert.rejects(savePostEdit(editor, async () => { throw new ApiError('validation', { status: 400 }) }))
  assert.equal(editor.getSnapshot().needsCheck, false)
})
test('slow feed refresh cannot revert a confirmed edit or restore a deleted card', async () => {
  const gate = deferred(); let reads = 0
  const store = await started({ getFeed: async () => ++reads === 1 ? page([post(), post('b')]) : gate.promise })
  const reading = store.refresh()
  await store.editPost('a', draft({ content: 'new text' })); await store.deletePost('b')
  gate.resolve(page([post(), post('b')])); await reading
  assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['a'])
  assert.equal(store.getSnapshot().posts[0].content, 'new text')
})
test('comment count confirmed during edit is not overwritten by its older DTO', async () => {
  const gate = deferred(); const store = await started({ updatePost: async () => gate.promise })
  const writing = store.editPost('a', draft()); store.setCommentCount('a', 8)
  gate.resolve(post('a', { comments_count: 2 })); await writing
  assert.equal(store.getSnapshot().posts[0].comments_count, 8)
})
test('failed edit retains card and draft; ambiguous write stays blocked across refresh until GET', async () => {
  let writes = 0
  let readFails = true
  const store = await started({ updatePost: async () => { writes++; throw new ApiError('offline', { status: 0, code: 'NETWORK_ERROR' }) },
    getPost: async id => { if (readFails) throw new ApiError('still offline', { status: 0 }); return post(id) } })
  const values = draft({ content: 'pending', files: [photo()] })
  await assert.rejects(store.editPost('a', values), /offline/)
  assert.equal(values.files.length, 1); assert.equal(values.content, 'pending')
  await store.refresh(); assert.equal(store.getSnapshot().postActionUncertain.a, true)
  await assert.rejects(store.editPost('a', values), { code: 'BUSY' })
  assert.equal(writes, 1)
  await assert.rejects(store.checkPost('a'), /still offline/)
  assert.equal(store.getSnapshot().postActionUncertain.a, true)
  readFails = false
  await store.checkPost('a'); assert.equal(store.getSnapshot().postActionUncertain.a, false)
  assert.equal(values.content, 'pending') // GET never silently erases the editor.
})
test('known 401/manual-retry and 403 failures do not mark a write as uncertain', async () => {
  for (const failure of [new ApiError('retry', { status: 401, code: 'RETRY_REQUIRED' }), new ApiError('forbidden', { status: 403 })]) {
    const store = await started({ updatePost: async () => { throw failure } })
    await assert.rejects(store.editPost('a', draft()))
    assert.equal(store.getSnapshot().postActionUncertain.a, false)
    assert.equal(store.getSnapshot().posts.length, 2)
  }
})
test('delete only removes after confirmation; 404 on reconciliation also removes', async () => {
  const gate = deferred(); const store = await started({ deletePost: async () => gate.promise })
  const writing = store.deletePost('a'); assert.equal(store.getSnapshot().posts.length, 2)
  gate.resolve({ post_id: 'a' }); await writing; assert.equal(store.getSnapshot().posts.length, 1)
  const missing = await started({ getPost: async () => { throw new ApiError('gone', { status: 404 }) } })
  await assert.rejects(missing.checkPost('a'), { status: 404 }); assert.equal(missing.getSnapshot().posts.length, 1)
})
test('leaving feed aborts edit and ignores a transport response that arrives later', async () => {
  const gate = deferred(); let signal
  const store = await started({ updatePost: async (_, __, options) => { signal = options.signal; return gate.promise } })
  const pending = store.editPost('a', draft()); const rejected = assert.rejects(pending, { name: 'AbortError' })
  store.dispose(); gate.resolve(post('a', { content: 'stale' })); await rejected
  assert.equal(signal.aborted, true); assert.equal(store.getSnapshot().posts[0].content, 'a')
})
test('service validates update/delete confirmation and sends authenticated FormData', async () => {
  const calls = []
  const service = createPostService({ request: async (path, options) => { calls.push({ path, options }); return { data: post('wrong') } } })
  await assert.rejects(service.updatePost('a', draft()), { code: 'INVALID_RESPONSE' })
  assert.equal(calls[0].options.method, 'PUT'); assert.equal(calls[0].options.auth, true)
  assert.ok(calls[0].options.body instanceof FormData)
  await assert.rejects(service.deletePost('a'), { code: 'INVALID_RESPONSE' })
  assert.equal(calls[1].options.method, 'DELETE')
  await assert.rejects(service.getPost('a'), { code: 'INVALID_RESPONSE' })
})
