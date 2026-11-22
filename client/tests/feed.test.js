import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createFeedStore, mergePosts } from '../src/features/feed/feedStore.js'
import { createDraftRegistry } from '../src/features/feed/draftStore.js'
import { createPostService } from '../src/features/feed/postService.js'
import { addImages, buildPostForm, characterCount, MAX_IMAGE_BYTES, validatePost } from '../src/features/feed/postValidation.js'
import { resolveMediaUrl } from '../src/services/mediaUrl.js'
import { ApiError } from '../src/services/apiClient.js'

const post = (id, changes = {}) => ({ post_id: id, content: id, reactions_count: { total: 0 }, my_reaction: null, ...changes })
const page = (posts = [], hasNext = false, cursor = null) => ({ posts, hasNext, cursor })
const photo = (name = 'photo.png', type = 'image/png') => new File(['photo bytes'], name, { type, lastModified: 1 })
const draft = (changes = {}) => ({ content: 'Xin chào', visibility: 'PUBLIC', files: [], ...changes })
function deferred() { let resolve; let reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
function service(overrides = {}) {
  return { getFeed: async () => page([post('a')]), createPost: async () => post('new'),
    toggleLike: async () => ({ action: 'CREATED', my_reaction: 'LIKE', reactions_count: { total: 1 } }),
    getPost: async id => post(id), ...overrides }
}

test('pagination preserves changed existing cards, removes duplicates and preserves server order', () => {
  const existing = [post('a', { my_reaction: 'LIKE' })]
  const merged = mergePosts(existing, [post('a'), post('b'), post('b'), post('c')])
  assert.deepEqual(merged.map(value => value.post_id), ['a', 'b', 'c'])
  assert.equal(merged[0].my_reaction, 'LIKE')
})

test('load-more uses cursor and only one request can load the same page', async () => {
  const gate = deferred()
  const cursors = []
  const store = createFeedStore(service({ getFeed: async ({ cursor }) => {
    cursors.push(cursor)
    return cursor ? gate.promise : page([post('a')], true, 'a')
  } }))
  await store.start()
  const first = store.loadMore()
  assert.equal(first, store.loadMore())
  gate.resolve(page([post('a'), post('b')]))
  await first
  await store.loadMore()
  assert.deepEqual(cursors, [null, 'a'])
  assert.deepEqual(store.getSnapshot().posts.map(item => item.post_id), ['a', 'b'])
  assert.equal(store.getSnapshot().hasNext, false)
})

test('load-more failure preserves cards/cursor and retry requests the same cursor', async () => {
  let failed = true
  const store = createFeedStore(service({ getFeed: async ({ cursor }) => {
    if (!cursor) return page([post('a')], true, 'a')
    if (failed) throw new Error('offline')
    return page([post('b')])
  } }))
  await store.start()
  await store.loadMore()
  assert.equal(store.getSnapshot().posts.length, 1)
  assert.equal(store.getSnapshot().cursor, 'a')
  assert.equal(store.getSnapshot().moreError.message, 'offline')
  failed = false
  await store.loadMore()
  assert.equal(store.getSnapshot().posts.length, 2)
  assert.equal(store.getSnapshot().moreError, null)
})

test('refresh invalidates a slow older page even if transport ignores abort', async () => {
  const gate = deferred()
  let latest = false
  const store = createFeedStore(service({ getFeed: async ({ cursor }) => cursor ? gate.promise : page([post(latest ? 'fresh' : 'a')], true, 'a') }))
  await store.start()
  const old = store.loadMore()
  latest = true
  await store.refresh()
  gate.resolve(page([post('stale')]))
  await old
  assert.deepEqual(store.getSnapshot().posts.map(item => item.post_id), ['fresh'])
})

test('StrictMode start/dispose/start cannot apply the first stale response', async () => {
  const first = deferred()
  let count = 0
  const store = createFeedStore(service({ getFeed: async () => ++count === 1 ? first.promise : page([post('current')]) }))
  const old = store.start()
  store.dispose()
  await store.start()
  first.resolve(page([post('stale')]))
  await old
  assert.equal(store.getSnapshot().posts[0].post_id, 'current')
})

test('a new user gets an empty controller and old requests cannot restore previous posts', async () => {
  const gate = deferred()
  const previous = createFeedStore(service({ getFeed: async () => gate.promise }))
  const old = previous.start()
  previous.dispose()
  const next = createFeedStore(service({ getFeed: async () => page() }))
  await next.start()
  gate.resolve(page([post('private-user-a')]))
  await old
  assert.equal(previous.getSnapshot().posts.length, 0)
  assert.equal(next.getSnapshot().posts.length, 0)
})

test('double submit sends one write; confirmed creation survives an older initial feed response', async () => {
  const feed = deferred()
  const create = deferred()
  let writes = 0
  const store = createFeedStore(service({ getFeed: async () => feed.promise,
    createPost: async () => { writes += 1; return create.promise } }))
  const reading = store.start()
  const first = store.createPost(draft())
  assert.equal(first, store.createPost(draft()))
  create.resolve(post('new'))
  await first
  feed.resolve(page([post('old')]))
  await reading
  assert.equal(writes, 1)
  assert.deepEqual(store.getSnapshot().posts.map(item => item.post_id), ['new', 'old'])
})

test('creation failure never inserts fake posts or clears a user draft', async () => {
  const registry = createDraftRegistry()
  const saved = registry.forUser('a')
  const image = photo()
  saved.set(draft({ files: [image] }))
  const store = createFeedStore(service({ createPost: async () => { throw new ApiError('offline', { code: 'NETWORK_ERROR' }) } }))
  await assert.rejects(store.createPost(saved.getSnapshot()), { code: 'NETWORK_ERROR' })
  assert.equal(store.getSnapshot().posts.length, 0)
  assert.equal(store.getSnapshot().creating, false)
  assert.equal(saved.getSnapshot().files[0], image)
  assert.equal(saved.getSnapshot().content, 'Xin chào')
})

test('a pending post follows the draft to the next route and survives a stale timeline response', async () => {
  const draft = createDraftRegistry().forUser('a')
  const image = photo()
  draft.set({ content: 'Nháp dùng chung', files: [image], visibility: 'FRIENDS' })
  const write = deferred(), timeline = deferred()
  let writes = 0
  const source = createFeedStore(service({ createPost: async (values, { signal }) => {
    writes += 1
    assert.equal(values.files[0], image)
    assert.equal(values.visibility, 'FRIENDS')
    assert.equal(signal.aborted, false)
    return write.promise
  } }), 10, { composerDraft: draft })
  await source.start()
  const sending = source.createPost(draft.getSnapshot())
  source.dispose()

  const target = createFeedStore(service({ getFeed: async () => timeline.promise }), 10, { composerDraft: draft })
  const reading = target.start()
  assert.equal(target.getSnapshot().creating, true)
  assert.equal(target.createPost(draft.getSnapshot()), sending)
  write.resolve(post('new'))
  await sending
  timeline.resolve(page([post('old'), post('new')]))
  await reading
  assert.equal(writes, 1)
  assert.equal(draft.getSnapshot().content, '')
  assert.equal(draft.getSnapshot().files.length, 0)
  assert.deepEqual(target.getSnapshot().posts.map(item => item.post_id), ['new', 'old'])
  assert.equal(source.getSnapshot().posts.some(item => item.post_id === 'new'), false)
  target.dispose()
})

test('an uncertain send locks the shared draft until the user checks and chooses to retry', async () => {
  const registry = createDraftRegistry()
  const saved = registry.forUser('a')
  saved.set(draft())
  let writes = 0
  const store = createFeedStore(service({ createPost: async () => {
    writes += 1
    throw new ApiError('timeout', { code: 'TIMEOUT' })
  } }), 10, { composerDraft: saved })
  await assert.rejects(store.createPost(saved.getSnapshot()), { code: 'TIMEOUT' })
  store.dispose()
  const reopened = registry.forUser('a')
  assert.equal(reopened.getSnapshot().needsCheck, true)
  reopened.allowRetry()
  await assert.rejects(reopened.submit(reopened.getSnapshot(), async () => { writes += 1 }))
  assert.equal(writes, 1)
  assert.equal(reopened.getSnapshot().content, 'Xin chào')
  reopened.markChecked()
  reopened.allowRetry()
  await reopened.submit(reopened.getSnapshot(), async () => { writes += 1; return post('new') })
  assert.equal(writes, 2)
  assert.equal(reopened.getSnapshot().content, '')
})

test('signing out aborts a shared publication even after the originating route unmounts', async () => {
  const registry = createDraftRegistry()
  const saved = registry.forUser('a')
  saved.set(draft())
  const gate = deferred()
  let signal
  const store = createFeedStore(service({ createPost: async (_, options) => {
    signal = options.signal
    return gate.promise
  } }), 10, { composerDraft: saved })
  const sending = assert.rejects(store.createPost(saved.getSnapshot()), { name: 'AbortError' })
  store.dispose()
  assert.equal(signal.aborted, false)
  registry.observeSession({ status: 'signing-out' })
  assert.equal(signal.aborted, true)
  gate.resolve(post('late'))
  await sending
  assert.equal(saved.getSnapshot().published, null)
  assert.equal(registry.forUser('a').getSnapshot().content, '')
})

test('leaving the page aborts a write and ignores its late success', async () => {
  const gate = deferred()
  let signal
  const store = createFeedStore(service({ createPost: async (_, options) => { signal = options.signal; return gate.promise } }))
  const creating = assert.rejects(store.createPost(draft()), { name: 'AbortError' })
  store.dispose()
  assert.equal(signal.aborted, true)
  gate.resolve(post('late'))
  await creating
  assert.equal(store.getSnapshot().posts.length, 0)
})

test('like deduplicates clicks and trusts server summary rather than guessing counters', async () => {
  const gate = deferred()
  let writes = 0
  const store = createFeedStore(service({ toggleLike: async () => { writes += 1; return gate.promise } }))
  await store.start()
  const liking = store.toggleLike('a')
  assert.equal(liking, store.toggleLike('a'))
  gate.resolve({ action: 'CREATED', my_reaction: 'LIKE', reactions_count: { total: 8, LIKE: 3, LOVE: 5 } })
  await liking
  assert.equal(writes, 1)
  assert.equal(store.getSnapshot().posts[0].reactions_count.total, 8)
  assert.equal(store.getSnapshot().posts[0].my_reaction, 'LIKE')
})

test('ambiguous like failure locks mutations until a safe GET reconciliation succeeds', async () => {
  let writes = 0
  let reads = 0
  const store = createFeedStore(service({
    toggleLike: async () => { writes += 1; throw new ApiError('timeout', { code: 'TIMEOUT' }) },
    getPost: async id => { reads += 1; return post(id, { my_reaction: 'LIKE', reactions_count: { total: 1 } }) },
  }))
  await store.start()
  await store.toggleLike('a')
  await store.toggleLike('a')
  assert.equal(writes, 1)
  assert.equal(store.getSnapshot().uncertainPosts.a, true)
  await store.reconcilePost('a')
  assert.equal(reads, 1)
  assert.equal(store.getSnapshot().uncertainPosts.a, false)
  assert.equal(store.getSnapshot().postErrors.a, null)
  assert.equal(store.getSnapshot().posts[0].my_reaction, 'LIKE')
})

test('401 retry-required leaves the draft/like unchanged and is not treated as an ambiguous mutation', async () => {
  const store = createFeedStore(service({ toggleLike: async () => { throw new ApiError('try again', { code: 'RETRY_REQUIRED' }) } }))
  await store.start()
  await store.toggleLike('a')
  assert.equal(store.getSnapshot().uncertainPosts.a, false)
  assert.equal(store.getSnapshot().posts[0].my_reaction, null)
  assert.equal(store.getSnapshot().postErrors.a.code, 'RETRY_REQUIRED')
})

test('inaccessible/deleted post is removed after backend 404', async () => {
  const store = createFeedStore(service({ toggleLike: async () => { throw new ApiError('not found', { status: 404 }) } }))
  await store.start()
  await store.toggleLike('a')
  assert.equal(store.getSnapshot().posts.length, 0)
  assert.ok(store.getSnapshot().notice)
})

test('refresh cannot overwrite an in-flight reaction, and refresh clears resolved uncertainty', async () => {
  const gate = deferred()
  let loads = 0
  const store = createFeedStore(service({ getFeed: async () => { loads += 1; return page([post('a')]) }, toggleLike: async () => gate.promise }))
  await store.start()
  const like = store.toggleLike('a')
  await store.refresh()
  assert.equal(loads, 1)
  gate.reject(new ApiError('offline', { code: 'NETWORK_ERROR' }))
  await like
  await store.refresh()
  assert.equal(store.getSnapshot().uncertainPosts.a, undefined)
  assert.equal(loads, 2)
})

test('drafts are user-scoped, survive temporary session errors, and clear on logout/new login', () => {
  const registry = createDraftRegistry()
  const a = registry.forUser('a')
  a.set(draft({ files: [photo()] }))
  registry.observeSession({ status: 'error' })
  assert.equal(registry.forUser('a'), a)
  assert.equal(registry.forUser('b').getSnapshot().content, '')
  registry.observeSession({ status: 'signing-out' })
  assert.equal(a.getSnapshot().files.length, 0)
  assert.equal(registry.forUser('a').getSnapshot().content, '')
  registry.forUser('a').set({ content: 'another draft' })
  registry.observeSession({ status: 'authenticating' })
  assert.equal(registry.forUser('a').getSnapshot().content, '')
})

test('valid post modes include text-only, image-only and all three privacy values', () => {
  assert.equal(validatePost(draft({ content: '   ' })), 'Hãy viết điều gì đó hoặc chọn ít nhất một ảnh.')
  for (const visibility of ['PUBLIC', 'FRIENDS', 'PRIVATE']) assert.equal(validatePost(draft({ visibility })), null)
  assert.equal(validatePost(draft({ content: '', files: [photo()] })), null)
  assert.ok(validatePost(draft({ visibility: 'INVALID' })))
  assert.equal(characterCount('🙂'), 1)
  assert.equal(validatePost(draft({ content: '🙂'.repeat(10000) })), null)
  assert.ok(validatePost(draft({ content: 'a'.repeat(10001) })))
})

test('image validation handles exact limits, empty files, invalid MIME and too many photos', () => {
  const fake = { name: 'large.png', type: 'image/png', size: MAX_IMAGE_BYTES }
  assert.equal(validatePost(draft({ files: [fake] })), null)
  assert.ok(validatePost(draft({ files: [{ ...fake, size: MAX_IMAGE_BYTES + 1 }] })))
  assert.ok(validatePost(draft({ files: [{ ...fake, size: 0 }] })))
  assert.ok(validatePost(draft({ files: [photo('bad.svg', 'image/svg+xml')] })))
  assert.ok(validatePost(draft({ files: [photo('video.mp4', 'video/mp4')] })))
  assert.ok(validatePost(draft({ files: Array.from({ length: 11 }, (_, i) => photo(`${i}.png`)) })))
})

test('selection deduplicates photos and rejects invalid batch without losing previous selection', () => {
  const previous = [photo()]
  assert.equal(addImages(previous, [photo()]).files.length, 1)
  const selected = addImages(previous, [photo('good.jpg', 'image/jpeg'), photo('bad.exe', 'application/octet-stream')])
  assert.equal(selected.files, previous)
  assert.ok(selected.error)
})

test('FormData uses repeated media fields and preserves the selected visibility', () => {
  const form = buildPostForm(draft({ content: '  Hello  ', visibility: 'PRIVATE', files: [photo('1.png'), photo('2.png')] }))
  assert.equal(form.get('content'), 'Hello')
  assert.equal(form.get('visibility'), 'PRIVATE')
  assert.deepEqual(form.getAll('media').map(file => file.name), ['1.png', '2.png'])
})

test('feed API preserves metadata/cursor contract and rejects a non-advancing cursor', async () => {
  const calls = []
  const api = { request: async (path, options) => {
    calls.push({ path, options })
    return { data: [post('a')], meta: { has_next: true, next_cursor: 'a' } }
  } }
  const posts = createPostService(api)
  assert.equal((await posts.getFeed()).cursor, 'a')
  assert.equal(calls[0].options.auth, true)
  await assert.rejects(posts.getFeed({ cursor: 'a' }), { code: 'INVALID_RESPONSE' })
})

test('media URLs support proxy/remote API while rejecting executable URLs and traversal', () => {
  assert.equal(resolveMediaUrl('/uploads/posts/a.png'), '/uploads/posts/a.png')
  assert.equal(resolveMediaUrl('/uploads/posts/a.png', 'https://api.example.test/api'), 'https://api.example.test/uploads/posts/a.png')
  assert.equal(resolveMediaUrl('https://images.example.test/a.png'), 'https://images.example.test/a.png')
  for (const bad of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//evil.test/a.png', '/uploads/../api/health', '/uploads/%2e%2e/api/health']) assert.equal(resolveMediaUrl(bad), null)
})

test('disposed reaction cannot write into a later view even when server resolves late', async () => {
  const gate = deferred()
  const store = createFeedStore(service({ toggleLike: async () => gate.promise }))
  await store.start()
  const like = store.toggleLike('a')
  store.dispose()
  gate.resolve({ my_reaction: 'LIKE', reactions_count: { total: 1 } })
  await like
  await setImmediate()
  assert.equal(store.getSnapshot().posts[0].my_reaction, null)
})
