import test from 'node:test'
import assert from 'node:assert/strict'
import { createProfilePostsService } from '../src/features/feed/profilePostsService.js'
import { collectProfilePhotos } from '../src/features/profile/profilePhotos.js'

test('the profile gallery preserves photo order and keeps a source link when an image URL is unusable', () => {
  const first = { media_id: 'a', type: 'IMAGE', url: '/uploads/first.png' }
  const posts = [
    { post_id: 'newer', media: [first, first, { type: 'VIDEO', url: '/uploads/clip.mp4' }, { type: 'IMAGE', url: 'javascript:alert(1)' }] },
    { post_id: 'older', media: [{ media_id: 'a', type: 'IMAGE', url: 'https://example.test/photo.png' }] },
  ]
  assert.deepEqual(collectProfilePhotos(posts).map(({ source, src }) => [source, src]), [
    ['/posts/newer', '/uploads/first.png'], ['/posts/newer', null], ['/posts/older', 'https://example.test/photo.png'],
  ])
})
import { createFeedStore } from '../src/features/feed/feedStore.js'

test('profile pagination checks availability, author and page, forwards abort signal', async () => {
  const calls = [], signal = new AbortController().signal
  const service = createProfilePostsService({ request: async (path, options) => {
    calls.push({ path, options })
    return path.includes('/account/') ? {} : { data: [{ post_id: 'p', user_id: 'u' }], meta: { current_page: options.query.page, has_next: options.query.page === 1 } }
  } }, 'u')
  const first = await service.getFeed({ signal })
  assert.equal(first.cursor, 2)
  assert.equal((await service.getFeed({ cursor: first.cursor, signal })).hasNext, false)
  assert.equal(calls[1].options.query.page, 1)
  assert.equal(calls[3].options.query.page, 2)
  assert.ok(calls.every(call => call.options.signal === signal && call.options.auth))
  const bad = createProfilePostsService({ request: async path => path.includes('/account/') ? {} : { data: [{ post_id: 'p', user_id: 'other' }], meta: { current_page: 1, has_next: false } } }, 'u')
  await assert.rejects(bad.getFeed(), { code: 'INVALID_RESPONSE' })
})

test('refresh removes old authorized content even when the new read fails', async () => {
  let fail = false
  const store = createFeedStore({ getFeed: async () => {
    if (fail) throw Object.assign(new Error('offline'), { status: 0 })
    return { posts: [{ post_id: 'private' }], cursor: 2, hasNext: true }
  } }, 10, { clearOnRefresh: true })
  await store.start(); fail = true
  const refreshing = store.refresh()
  assert.deepEqual(store.getSnapshot().posts, [])
  await refreshing
  assert.equal(store.getSnapshot().status, 'error')
  assert.deepEqual(store.getSnapshot().posts, [])
  store.dispose()
})

test('unavailable next page removes prior content and late disposed reads cannot restore it', async () => {
  let resolve, calls = 0
  const store = createFeedStore({ getFeed: async () => {
    if (++calls === 1) return { posts: [{ post_id: 'p' }], cursor: 2, hasNext: true }
    if (calls === 2) throw Object.assign(new Error('missing'), { status: 404 })
    return new Promise(done => { resolve = done })
  } }, 10, { clearOnRefresh: true })
  await store.start(); await store.loadMore()
  assert.deepEqual(store.getSnapshot().posts, [])
  const pending = store.refresh(); store.dispose()
  resolve({ posts: [{ post_id: 'late' }], hasNext: false })
  await pending; assert.deepEqual(store.getSnapshot().posts, [])
})
