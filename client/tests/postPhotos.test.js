import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPostPhotoStore, postImages, photoKeyDirection, photoSwipe } from '../src/features/photos/postPhotoStore.js'
import { collectProfilePhotos } from '../src/features/profile/profilePhotos.js'

const photo = (id, url = `/uploads/${id}.png`) => ({ media_id: id, type: 'IMAGE', url })
const post = (media = [photo('a'), photo('b')]) => ({ post_id: 'post', media, author: { full_name: 'Người đăng' } })
const options = { postId: 'post', mediaId: 'b' }
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }

test('image list excludes videos, deduplicates IDs in server order and retains invalid URL placeholders safely', () => {
  const value = post([photo('a'), { type: 'VIDEO', url: '/uploads/clip.mp4' }, photo('b'), photo('a'), photo('unsafe', 'javascript:alert(1)'), { type: 'IMAGE', url: '/uploads/legacy.png' }])
  const images = postImages(value, 'https://api.example/api')
  assert.deepEqual(images.map(({ id, mediaIndex }) => [id, mediaIndex]), [['a', 0], ['b', 2], ['unsafe', 4], [null, 5]])
  assert.equal(images[0].src, 'https://api.example/uploads/a.png')
  assert.equal(images[2].src, null)
  assert.throws(() => postImages({}), { code: 'INVALID_RESPONSE' })
})

test('opening waits for an authorized read, selects clicked ID beyond card preview and never uses stale card URLs', async () => {
  const gate = deferred(), calls = []
  const store = createPostPhotoStore({ getPost: (id, request) => { calls.push([id, request]); return gate.promise } }, { postId: 'post', mediaId: 'f' })
  const loading = store.start()
  assert.equal(store.getSnapshot().status, 'loading'); assert.deepEqual(store.getSnapshot().images, [])
  gate.resolve(post(['a', 'b', 'c', 'd', 'e', 'f'].map(id => photo(id))))
  await loading
  assert.equal(store.getSnapshot().index, 5); assert.equal(store.getSnapshot().images.length, 6)
  assert.equal(store.getSnapshot().author, 'Người đăng'); assert.ok(calls[0][1].signal)
  store.dispose()
})

test('navigation cycles, thumbnail selects, and reload retains identity when earlier images are reordered or removed', async () => {
  let current = post()
  const store = createPostPhotoStore({ getPost: async () => current }, options)
  await store.start(); assert.equal(store.getSnapshot().index, 1)
  store.move(1); assert.equal(store.getSnapshot().index, 0)
  store.move(-1); assert.equal(store.getSnapshot().index, 1)
  store.choose(0); store.choose(-1); store.choose(4); store.move(0)
  assert.equal(store.getSnapshot().index, 0)
  current = post([photo('b'), photo('a', '/uploads/new-a.png')]); await store.reload()
  assert.equal(store.getSnapshot().index, 1)
  assert.equal(store.getSnapshot().images[1].src, '/uploads/new-a.png')
  store.dispose()
})

test('removed selected photo requires explicit choice; empty/video-only posts remain empty', async () => {
  let current = post([photo('a')])
  const store = createPostPhotoStore({ getPost: async () => current }, options)
  await store.start(); assert.equal(store.getSnapshot().selectionMissing, true)
  store.choose(0); assert.equal(store.getSnapshot().selectionMissing, false)
  store.move(1); assert.equal(store.getSnapshot().index, 0)
  current = post([{ type: 'VIDEO', url: '/uploads/video.mp4' }]); await store.reload()
  assert.deepEqual(store.getSnapshot().images, []); assert.equal(store.getSnapshot().selectionMissing, false)
  store.dispose()
})

test('legacy media can select by original mixed-media index without counting videos as photos', async () => {
  const store = createPostPhotoStore({ getPost: async () => post([{ type: 'VIDEO' }, { type: 'IMAGE', url: '/uploads/legacy.png' }]) }, { postId: 'post', mediaIndex: 1 })
  await store.start(); assert.equal(store.getSnapshot().selectionMissing, false)
  assert.equal(store.getSnapshot().images.length, 1); assert.equal(store.getSnapshot().index, 0)
  store.dispose()
})

test('revalidating access clears images, author and caption until a new authorized read succeeds', async () => {
  let denied = false; const gate = deferred()
  const original = { ...post(), content: 'Chú thích bài viết' }
  const store = createPostPhotoStore({ getPost: async () => denied ? gate.promise : original }, options)
  await store.start(); denied = true
  assert.equal(store.getSnapshot().content, original.content)
  const refreshing = store.reload()
  assert.deepEqual(store.getSnapshot().images, []); assert.equal(store.getSnapshot().author, '')
  assert.equal(store.getSnapshot().content, '')
  assert.equal(store.reload(), refreshing)
  gate.reject(Object.assign(new Error('denied'), { status: 404 })); await refreshing
  assert.equal(store.getSnapshot().status, 'error'); assert.deepEqual(store.getSnapshot().images, [])
  assert.equal(store.getSnapshot().content, '')
  store.dispose()
})

test('failed reads are retryable, malformed response or wrong identity cannot expose media', async () => {
  for (const value of [{ ...post(), post_id: 'other' }, { post_id: 'post', media: null }]) {
    const store = createPostPhotoStore({ getPost: async () => value }, options)
    await store.start(); assert.equal(store.getSnapshot().error.code, 'INVALID_RESPONSE'); assert.deepEqual(store.getSnapshot().images, [])
    store.dispose()
  }
  let offline = true
  const store = createPostPhotoStore({ getPost: async () => { if (offline) throw new Error('offline'); return post() } }, options)
  await store.start(); assert.equal(store.getSnapshot().status, 'error')
  offline = false; await store.reload(); assert.equal(store.getSnapshot().status, 'ready')
  store.dispose()
})

test('close/logout aborts reads, clears URLs and ignores late responses; StrictMode restart accepts only new request', async () => {
  const first = deferred(); let calls = 0, signal
  const store = createPostPhotoStore({ getPost: async (id, request) => { calls++; if (calls === 1) { signal = request.signal; return first.promise } return post([photo('new')]) } }, options)
  const old = store.start(); store.dispose()
  assert.equal(signal.aborted, true); assert.deepEqual(store.getSnapshot().images, [])
  await store.start(); first.resolve(post()); await old
  assert.deepEqual(store.getSnapshot().images.map(image => image.id), ['new'])
  store.dispose(); const before = store.getSnapshot(); await store.reload(); assert.equal(store.getSnapshot(), before)
})

test('arrow navigation respects editing targets, composition, default prevention and modifier shortcuts', () => {
  assert.equal(photoKeyDirection({ key: 'ArrowRight' }), 1)
  assert.equal(photoKeyDirection({ key: 'ArrowLeft', target: { tagName: 'BUTTON' } }), -1)
  for (const change of [{ ctrlKey: true }, { altKey: true }, { shiftKey: true }, { metaKey: true }, { isComposing: true }, { defaultPrevented: true }, { target: { tagName: 'INPUT' } }, { target: { tagName: 'VIDEO' } }, { target: { isContentEditable: true } }]) assert.equal(photoKeyDirection({ key: 'ArrowRight', ...change }), 0)
  assert.equal(photoKeyDirection({ key: 'Escape' }), 0)
})

test('swipe only accepts deliberate horizontal motion from the same pointer and leaves vertical/pinch gestures alone', () => {
  const start = { id: 1, x: 200, y: 100 }
  assert.equal(photoSwipe(start, { id: 1, x: 100, y: 110 }), 1)
  assert.equal(photoSwipe(start, { id: 1, x: 300, y: 110 }), -1)
  for (const end of [{ id: 1, x: 180, y: 100 }, { id: 1, x: 100, y: 220 }, { id: 2, x: 100, y: 100 }, { id: 1, x: NaN, y: 0 }]) assert.equal(photoSwipe(start, end), 0)
  assert.equal(photoSwipe(null, { id: 1, x: 100, y: 100 }), 0)
})

test('profile gallery retains original post/media identity so a clicked photo uses the shared authorized viewer', () => {
  const photos = collectProfilePhotos([post([{ type: 'VIDEO' }, photo('a')])])
  assert.equal(photos[0].postId, 'post'); assert.equal(photos[0].mediaId, 'a'); assert.equal(photos[0].mediaIndex, 1)
  assert.equal(photos[0].source, '/posts/post')
})
