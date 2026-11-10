import test from 'node:test'
import assert from 'node:assert/strict'
import { postPath, postReturnPath } from '../src/services/postPath.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'
import { createPostDetailService } from '../src/features/feed/postDetailService.js'
import { createFeedStore } from '../src/features/feed/feedStore.js'

test('detail login and back navigation accept only local supported routes', () => {
  assert.equal(postPath('post-1'), '/posts/post-1')
  assert.equal(safeReturnTo('/posts/post-1'), '/posts/post-1')
  for (const bad of ['/posts/..', '/posts/%2fother', '/posts/%', '//evil.test', '/posts/a/b']) assert.equal(safeReturnTo(bad), '/feed')
  assert.equal(postReturnPath('/users/person-1'), '/users/person-1')
  assert.equal(postReturnPath('/profile?tab=photos'), '/profile?tab=photos')
  assert.equal(postReturnPath('/users/person-1?tab=photos'), '/users/person-1?tab=photos')
  for (const bad of ['/profile?next=/feed&tab=photos', '/users/%2f?tab=photos', '/users/person-1?tab=photos#extra']) assert.equal(postReturnPath(bad), '/feed')
  for (const bad of ['https://evil.test', '//evil.test', '/users/%2f', '/posts/p', undefined]) assert.equal(postReturnPath(bad), '/feed')
})

test('detail reads only its requested ID, rejects mismatched responses and propagates cancellation', async () => {
  const signal = new AbortController().signal
  const service = createPostDetailService({ request: async (path, options) => {
    assert.equal(path, '/v1/posts/p'); assert.equal(options.signal, signal)
    return { data: { post_id: 'p' } }
  } }, 'p')
  assert.deepEqual(await service.getFeed({ signal }), { posts: [{ post_id: 'p' }], hasNext: false, cursor: null })
  await assert.rejects(createPostDetailService({ request: async () => ({ data: { post_id: 'wrong' } }) }, 'p').getFeed(), { code: 'INVALID_RESPONSE' })
})

test('detail loses its content on confirmed unavailability and delete', async () => {
  let unavailable = false
  const service = createPostDetailService({ request: async (path, options) => {
    if (unavailable) throw Object.assign(new Error('missing'), { status: 404 })
    return { data: options.method === 'DELETE' ? { post_id: 'p' } : { post_id: 'p', user_id: 'u' } }
  } }, 'p')
  const store = createFeedStore(service, 10, { clearOnRefresh: true })
  await store.start(); await store.deletePost('p'); assert.deepEqual(store.getSnapshot().posts, [])
  await store.refresh(); unavailable = true
  await store.reconcilePost('p'); assert.deepEqual(store.getSnapshot().posts, [])
  await store.refresh(); assert.equal(store.getSnapshot().error.status, 404)
  store.dispose()
})
