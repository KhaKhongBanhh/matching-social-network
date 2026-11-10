import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createPostShareRegistry, createPostShareStore, postShareUrl, shareMessage, matchingConversations } from '../src/features/sharing/postShare.js'
import { messagePostLinks } from '../src/features/messages/postLinks.js'
import { postReturnPath } from '../src/services/postPath.js'

const origin = 'https://gan.example', row = { conversation_id: 'direct', type: 'DIRECT', other_member: { user_id: 'peer', full_name: 'Bạn Bình' } }
const group = { conversation_id: 'group', type: 'GROUP', name: 'Nhóm bạn' }
const receipt = { message_id: 'message' }
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
function setup({ send = async () => receipt, lookup = async () => receipt, getPost = async () => ({ post_id: 'post' }) } = {}) {
  const messages = { inbox: async () => ({ items: [row, group], next: null }), send, lookup }, posts = { getPost }
  const options = { messages, posts, userId: 'viewer', postId: 'post', origin, makeKey: () => 'fixed-key' }
  return { options, store: createPostShareStore(options) }
}
async function ready(store) { store.start(); await setImmediate(); store.select(row) }

test('share URL is canonical, rejects invalid IDs/schemes and sends note plus link without a post preview', () => {
  assert.equal(postShareUrl(`${origin}/feed?q=x`, 'post'), `${origin}/posts/post`)
  for (const [base, id] of [[origin, '../post'], ['javascript:alert(1)', 'post'], ['https://user:password@gan.example', 'post']]) assert.throws(() => postShareUrl(base, id))
  assert.equal(shareMessage(`${origin}/posts/post`, '  lời nhắn 😊  '), `lời nhắn 😊\n\n${origin}/posts/post`)
  assert.equal(shareMessage(`${origin}/posts/post`, '  '), `${origin}/posts/post`)
})

test('conversation filter searches DIRECT/GROUP names with NFC and preserves server order', () => {
  assert.deepEqual(matchingConversations([group, row], 'BẠN', 'viewer'), [group, row])
  assert.deepEqual(matchingConversations([group, row], 'Bình', 'viewer'), [row])
  assert.deepEqual(matchingConversations([group, row], 'unknown', 'viewer'), [])
})

test('send preflights source, locks selection/note, deduplicates clicks and retains receipt for deliberate next share', async () => {
  const gate = deferred(), payloads = []; let reads = 0
  const { store } = setup({ getPost: async () => { reads++; return {} }, send: async (...args) => { payloads.push(args); return gate.promise } })
  await ready(store); store.setNote('  Hay quá 😊  ')
  const pending = store.send(); await store.send()
  store.select(group); store.setNote('changed'); await setImmediate()
  assert.equal(payloads.length, 1); assert.equal(reads, 2)
  assert.equal(payloads[0][0], 'direct'); assert.equal(payloads[0][1], 'viewer')
  assert.equal(payloads[0][2].content, `Hay quá 😊\n\n${origin}/posts/post`)
  assert.equal(payloads[0][2].key, 'fixed-key')
  assert.equal(store.getSnapshot().selected.id, 'direct'); assert.equal(store.getSnapshot().note, '  Hay quá 😊  ')
  gate.resolve(receipt); await pending
  assert.equal(store.getSnapshot().receipt.messageId, 'message'); assert.equal(store.getSnapshot().note, '')
  await store.send(); assert.equal(payloads.length, 1)
  store.reset(); store.select(group); assert.equal(store.getSnapshot().selected.id, 'group')
  store.dispose()
})

test('source deleted between opening and sending blocks write and keeps editable note', async () => {
  let removed = false, writes = 0
  const { store } = setup({ getPost: async () => { if (removed) throw Object.assign(new Error('missing'), { status: 404 }); return {} }, send: async () => { writes++; return receipt } })
  await ready(store); store.setNote('keep me'); removed = true
  await store.send()
  assert.equal(writes, 0); assert.equal(store.getSnapshot().sourceStatus, 'error')
  assert.equal(store.getSnapshot().pending, null); assert.equal(store.getSnapshot().note, 'keep me')
  store.dispose()
})

test('5000 Unicode character limit includes note separator and URL', async () => {
  let writes = 0
  const { store } = setup({ send: async () => { writes++; return receipt } })
  await ready(store)
  const capacity = store.remaining('a')
  store.setNote('😊'.repeat(capacity + 2)); assert.ok(store.remaining(store.getSnapshot().note) < 0)
  await store.send(); assert.equal(writes, 0); assert.ok(store.getSnapshot().error)
  store.setNote('😊'.repeat(capacity + 1)); assert.equal(store.remaining(store.getSnapshot().note), 0)
  await store.send(); assert.equal(writes, 1)
  store.dispose()
})

test('lost response survives dialog close/reopen; lookup confirms even if source is no longer accessible', async () => {
  let writes = 0, removed = false
  const { store } = setup({ send: async () => { writes++; throw new Error('lost') }, getPost: async () => { if (removed) throw Object.assign(new Error('gone'), { status: 404 }); return {} } })
  await ready(store); store.setNote('do not change'); await store.send()
  const pending = store.getSnapshot().pending
  store.reset(); assert.equal(store.getSnapshot().pending, pending)
  store.dispose(); removed = true; store.start(); await setImmediate()
  await store.send(); assert.equal(writes, 1)
  await store.check()
  assert.equal(store.getSnapshot().receipt.messageId, 'message')
  assert.equal(store.getSnapshot().pending, null); assert.equal(writes, 1)
  store.dispose()
})

test('lookup missing permits explicit retry of same key/content/target, never an automatic retry', async () => {
  const payloads = [], { store } = setup({ send: async (id, user, pending) => {
    payloads.push(pending); if (payloads.length === 1) throw new Error('offline'); return receipt
  }, lookup: async () => null })
  await ready(store); store.setNote('first'); await store.send(); await store.check()
  assert.equal(store.getSnapshot().phase, 'retryable'); assert.equal(payloads.length, 1)
  store.select(group); store.setNote('second'); await store.send()
  assert.equal(payloads[0], payloads[1]); assert.equal(store.getSnapshot().receipt.conversationId, 'direct')
  store.dispose()
})

test('known membership rejection leaves note retryable and permits choosing another conversation', async () => {
  const { store } = setup({ send: async () => { throw Object.assign(new Error('not a member'), { status: 404 }) } })
  await ready(store); store.setNote('note'); await store.send()
  assert.equal(store.getSnapshot().pending, null); assert.equal(store.getSnapshot().note, 'note')
  store.select(group); assert.equal(store.getSnapshot().selected.id, 'group')
  store.dispose()
})

test('registry retains same-post pending state across navigation, isolates posts/users, aborts and ignores late results', async () => {
  const gate = deferred(); let signal
  const { options } = setup({ send: async (id, user, pending, requestSignal) => { signal = requestSignal; return gate.promise } })
  const registry = createPostShareRegistry(options), store = registry.forPost('post')
  await ready(store); store.setNote('kept'); const writing = store.send(); await setImmediate()
  registry.dispose(); assert.equal(signal.aborted, true)
  assert.equal(registry.forPost('post'), store)
  assert.equal(registry.forPost('other').getSnapshot().pending, null)
  const nextUser = createPostShareRegistry({ ...options, userId: 'new-user' })
  assert.equal(nextUser.forPost('post').getSnapshot().note, '')
  gate.resolve(receipt); await writing
  assert.equal(store.getSnapshot().receipt, null); assert.equal(store.getSnapshot().phase, 'uncertain')
  registry.dispose(); nextUser.dispose()
})

test('aborted preflight cannot start a message send even if source transport ignores abort', async () => {
  const gate = deferred(); let reading = false, writes = 0
  const { store } = setup({ getPost: async () => reading ? gate.promise : {}, send: async () => { writes++; return receipt } })
  await ready(store); reading = true
  const task = store.send(); store.dispose(); gate.resolve({}); await task
  assert.equal(writes, 0); assert.equal(store.getSnapshot().receipt, null)
})

test('received canonical local links navigate safely without fetching previews; other URLs stay plain text', () => {
  const text = `Hi\n${origin}/posts/post\nEnd`
  assert.deepEqual(messagePostLinks(text, origin), [{ text: 'Hi\n' }, { text: `${origin}/posts/post`, path: '/posts/post' }, { text: '\nEnd' }])
  for (const url of ['https://evil.test/posts/post', `${origin}/posts/post?redirect=x`, `${origin}/posts/post#x`, `${origin}/posts/bad%2Fid`, `${origin}/settings`, 'https://gan.example@evil.test/posts/post', `${origin}/posts/%E0%A4%A`]) {
    assert.deepEqual(messagePostLinks(url, origin), [{ text: url }])
  }
  assert.equal(postReturnPath('/messages/direct'), '/messages/direct')
  assert.equal(postReturnPath('/messages/direct?redirect=//evil.test'), '/feed')
})
