import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPostService } from '../src/features/feed/postService.js'
import { createFeedStore } from '../src/features/feed/feedStore.js'
import { REACTIONS, rankedReactions, reactionMenuPosition } from '../src/features/feed/reactions.js'
import { createReactionPress } from '../src/features/feed/reactionPress.js'
import { ApiError } from '../src/services/apiClient.js'

const counts = (changes = {}) => ({ total: 0, ...Object.fromEntries(REACTIONS.map(item => [item.type, 0])), ...changes })
const post = (changes = {}) => ({ post_id: 'a', my_reaction: null, reactions_count: counts(), content: 'Giữ nội dung', comments_count: 4, is_saved: true, ...changes })
const page = posts => ({ posts, cursor: null, hasNext: false })
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done }); return { promise, resolve } }
const service = (changes = {}) => ({ getFeed: async () => page([post()]), getPost: async () => post(), ...changes })

test('all six reaction choices reach the authenticated API with their exact type and cancellation signal', async () => {
  const calls = [], signal = new AbortController().signal
  const api = createPostService({ request: async (path, options) => {
    calls.push({ path, options })
    return { data: { action: 'CREATED', my_reaction: options.body.type, reactions_count: counts({ total: 1, [options.body.type]: 1 }) } }
  } })
  for (const { type } of REACTIONS) assert.equal((await api.toggleReaction('post /1', type, { signal })).my_reaction, type)
  assert.deepEqual(calls.map(call => call.options.body.type), REACTIONS.map(item => item.type))
  assert.ok(calls.every(call => call.path === '/v1/posts/post%20%2F1/reactions' && call.options.auth === true && call.options.method === 'POST' && call.options.signal === signal))
  assert.equal((await api.toggleLike('a')).my_reaction, 'LIKE')
})

test('invalid choices are rejected before sending, and mismatched/malformed receipts are never accepted', async () => {
  let writes = 0
  let response = { action: 'CREATED', my_reaction: 'LIKE', reactions_count: counts({ total: 1, LIKE: 1 }) }
  const api = createPostService({ request: async () => { writes++; return { data: response } } })
  await assert.rejects(api.toggleReaction('a', 'INVALID'), { code: 'INVALID_REACTION' })
  assert.equal(writes, 0)
  for (const invalid of [response, { ...response, my_reaction: 'LOVE', reactions_count: counts({ total: 3, LOVE: 1 }) },
    { action: 'REMOVED', my_reaction: 'LOVE', reactions_count: counts() },
    { action: 'CREATED', my_reaction: 'LOVE', reactions_count: counts({ total: -1 }) },
    { action: 'CREATED', my_reaction: 'LOVE', reactions_count: { total: 1, LOVE: '1' } },
    { action: 'UNKNOWN', my_reaction: 'LOVE', reactions_count: counts({ total: 1, LOVE: 1 }) }]) {
    response = invalid
    await assert.rejects(api.toggleReaction('a', 'LOVE'), { code: 'INVALID_RESPONSE' })
  }
  response = { action: 'REMOVED', my_reaction: null, reactions_count: counts() }
  assert.equal((await api.toggleReaction('a', 'LOVE')).my_reaction, null)
})

test('add, change and remove use server totals while preserving saved/comment/content fields', async () => {
  const updates = [
    { action: 'CREATED', my_reaction: 'LOVE', reactions_count: counts({ total: 8, LIKE: 7, LOVE: 1 }) },
    { action: 'UPDATED', my_reaction: 'HAHA', reactions_count: counts({ total: 8, LIKE: 7, HAHA: 1 }) },
    { action: 'REMOVED', my_reaction: null, reactions_count: counts({ total: 7, LIKE: 7 }) },
  ]
  const types = []
  const store = createFeedStore(service({ toggleReaction: async (_id, type) => { types.push(type); return updates.shift() } }))
  await store.start()
  for (const [type, expected, total] of [['LOVE', 'LOVE', 8], ['HAHA', 'HAHA', 8], ['HAHA', null, 7]]) {
    await store.toggleReaction('a', type)
    const value = store.getSnapshot().posts[0]
    assert.equal(value.my_reaction, expected); assert.equal(value.reactions_count.total, total)
    assert.equal(value.content, 'Giữ nội dung'); assert.equal(value.comments_count, 4); assert.equal(value.is_saved, true)
  }
  assert.deepEqual(types, ['LOVE', 'HAHA', 'HAHA'])
  store.dispose()
})

test('rapid repeats and different choices during one pending write share one request without a queued replay', async () => {
  const gate = deferred(), writes = []
  const store = createFeedStore(service({ toggleReaction: async (_id, type) => { writes.push(type); return gate.promise } }))
  await store.start()
  const pending = store.toggleReaction('a', 'LOVE')
  assert.equal(pending, store.toggleReaction('a', 'LOVE'))
  assert.equal(pending, store.toggleReaction('a', 'ANGRY'))
  assert.equal(store.getSnapshot().busyPosts.a, true)
  gate.resolve({ my_reaction: 'LOVE', reactions_count: counts({ total: 1, LOVE: 1 }) })
  await pending
  assert.deepEqual(writes, ['LOVE']); assert.equal(store.getSnapshot().posts[0].my_reaction, 'LOVE')
  store.dispose()
})

test('a committed write with a lost response stays locked until GET reconciliation, then a deliberate change is allowed', async () => {
  let actual = null, writes = 0, reads = 0
  const store = createFeedStore(service({
    toggleReaction: async (_id, type) => {
      actual = type; writes++
      if (writes === 1) throw new ApiError('Mất phản hồi', { code: 'TIMEOUT' })
      return { my_reaction: actual, reactions_count: counts({ total: 10, LIKE: 9, [actual]: 1 }) }
    },
    getPost: async () => { reads++; return post({ my_reaction: actual, reactions_count: counts({ total: 10, LIKE: 9, [actual]: 1 }) }) },
  }))
  await store.start()
  await store.toggleReaction('a', 'LOVE')
  assert.equal(store.getSnapshot().uncertainPosts.a, true)
  assert.equal(store.getSnapshot().posts[0].my_reaction, null)
  await store.toggleReaction('a', 'ANGRY'); assert.equal(writes, 1)
  await store.reconcilePost('a'); assert.equal(reads, 1); assert.equal(writes, 1)
  assert.equal(store.getSnapshot().posts[0].my_reaction, 'LOVE')
  await store.toggleReaction('a', 'ANGRY')
  assert.equal(writes, 2); assert.equal(store.getSnapshot().posts[0].my_reaction, 'ANGRY')
  store.dispose()
})

test('server failure and malformed reconciliation keep changes locked; a later confirmed read unlocks them', async () => {
  let correct = false, writes = 0
  const store = createFeedStore(service({
    toggleReaction: async () => { writes++; throw new ApiError('Máy chủ lỗi', { status: 500 }) },
    getPost: async () => correct ? post() : post({ my_reaction: 'OTHER' }),
  }))
  await store.start(); await store.toggleReaction('a', 'WOW'); await store.reconcilePost('a')
  assert.equal(store.getSnapshot().uncertainPosts.a, true)
  await store.toggleReaction('a', 'SAD'); assert.equal(writes, 1)
  correct = true; await store.reconcilePost('a')
  assert.equal(store.getSnapshot().uncertainPosts.a, false)
  store.dispose()
})

test('access loss removes the card and invalid input never reaches the service', async () => {
  let writes = 0
  const store = createFeedStore(service({ toggleReaction: async () => { writes++; throw new ApiError('Không còn quyền', { status: 404 }) } }))
  await store.start()
  await assert.rejects(store.toggleReaction('a', 'INVALID'), { code: 'INVALID_REACTION' }); assert.equal(writes, 0)
  await store.toggleReaction('a', 'SAD'); assert.equal(store.getSnapshot().posts.length, 0)
  store.dispose()
})

test('an old page cannot undo a confirmed reaction and a disposed account cannot update another account', async () => {
  const more = deferred(), pending = deferred()
  const a = createFeedStore(service({
    getFeed: async ({ cursor }) => cursor ? more.promise : { posts: [post()], hasNext: true, cursor: 'next' },
    toggleReaction: async (_id, type) => type === 'LOVE' ? { my_reaction: 'LOVE', reactions_count: counts({ total: 1, LOVE: 1 }) } : pending.promise,
  }))
  await a.start(); const reading = a.loadMore(); await a.toggleReaction('a', 'LOVE')
  more.resolve(page([post(), post({ post_id: 'b' })])); await reading
  assert.equal(a.getSnapshot().posts[0].my_reaction, 'LOVE')
  const writing = a.toggleReaction('a', 'WOW'); a.dispose()
  const b = createFeedStore(service()); await b.start()
  pending.resolve({ my_reaction: 'WOW', reactions_count: counts({ total: 1, WOW: 1 }) }); await writing
  assert.equal(a.getSnapshot().posts[0].my_reaction, 'LOVE')
  assert.equal(b.getSnapshot().posts[0].my_reaction, null)
  b.dispose()
})

function clock() {
  let time = 0, id = 0
  const jobs = new Map()
  return {
    schedule: (run, delay) => { jobs.set(++id, { at: time + delay, run }); return id },
    cancel: key => jobs.delete(key),
    tick(delta) { time += delta; for (const [key, job] of jobs) if (job.at <= time) { jobs.delete(key); job.run() } },
  }
}
const pointer = (changes = {}) => ({ pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: 20, clientY: 20, ...changes })

test('a quick tap remains a normal click; a hold opens the picker and suppresses exactly its generated click', () => {
  const time = clock(); let opens = 0
  const press = createReactionPress(() => opens++, time)
  press.down(pointer()); time.tick(200); press.up(pointer()); time.tick(500)
  assert.equal(opens, 0); assert.equal(press.consumeClick(), false)
  press.down(pointer()); time.tick(500); press.up(pointer())
  assert.equal(opens, 1); assert.equal(press.consumeClick(), true); assert.equal(press.consumeClick(), false)
  press.dispose()
})

test('scroll movement, cancellation and multitouch do not open the picker or cause an accidental reaction click', () => {
  const time = clock(); let opens = 0
  const press = createReactionPress(() => opens++, time)
  press.down(pointer()); press.move(pointer({ clientY: 40 })); time.tick(600); press.up(pointer())
  assert.equal(opens, 0); assert.equal(press.consumeClick(), true)
  press.down(pointer()); press.cancel(); time.tick(600); assert.equal(opens, 0)
  press.down(pointer()); press.down(pointer({ pointerId: 2, isPrimary: false })); time.tick(600)
  assert.equal(opens, 0); assert.equal(press.consumeClick(), true)
  press.down(pointer()); press.up(pointer()); assert.equal(press.consumeClick(), false)
  press.dispose()
})

test('pointer identity and disposal prevent unrelated releases and late timers from opening a stale picker', () => {
  const time = clock(); let opens = 0
  const press = createReactionPress(() => opens++, time)
  press.down(pointer()); press.up(pointer({ pointerId: 2 })); time.tick(500)
  assert.equal(opens, 1); press.cancel()
  press.down(pointer()); press.dispose(); time.tick(600); assert.equal(opens, 1)
  press.down(pointer({ pointerType: 'mouse' })); time.tick(600); assert.equal(opens, 1)
})

test('reaction summaries rank real counts and the picker stays inside narrow/right-edge and lower-space viewports', () => {
  assert.deepEqual(rankedReactions(counts({ total: 7, LIKE: 2, LOVE: 4, ANGRY: 1 })).map(item => item.type), ['LOVE', 'LIKE', 'ANGRY'])
  assert.deepEqual(rankedReactions({ total: 5, LIKE: -1, LOVE: '5' }), [])
  assert.deepEqual(reactionMenuPosition({ left: 250, top: 200, bottom: 244 }, { width: 296, height: 86 }, { width: 320, height: 740 }), { left: 12, top: 106 })
  assert.deepEqual(reactionMenuPosition({ left: 20, top: 20, bottom: 64 }, { width: 348, height: 86 }, { width: 1440, height: 900 }), { left: 20, top: 72 })
})
