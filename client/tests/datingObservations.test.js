import test from 'node:test'
import assert from 'node:assert/strict'
import { createObservationSender, observeCardVisibility, presentationFor } from '../src/features/dating/datingObservations.js'

const profile = { user: { user_id: 'qa' }, presentation_id: 'grid-token', presentation_key: 'k1',
  detail_presentation_id: 'detail-token', detail_presentation_key: 'k2' }
const grid = presentationFor(profile, 'INCOMING_LIKES_GRID')
const detail = presentationFor(profile, 'INCOMING_LIKES_DETAIL')
const flushed = () => new Promise(resolve => setImmediate(resolve))

test('No presentation on a basic card. Incoming grid and opened detail carry distinct evidence.', () => {
  assert.equal(presentationFor({ user: profile.user }, 'DISCOVER'), null)
  assert.equal(grid.presentation_id, 'grid-token')
  assert.equal(detail.presentation_id, 'detail-token')
  assert.notEqual(grid.key, detail.key)
})

test('Lost response retries original event time and fields, including after a token reissue.', async () => {
  const writes = []
  const sender = createObservationSender(async body => {
    writes.push(body)
    if (writes.length === 1) throw new Error('lost response')
  })
  try {
    sender.record('card_impression', grid)
    await flushed()
    sender.record('card_impression', { ...grid, presentation_id: 'refreshed' })
    sender.retry()
    await flushed()
    sender.record('card_impression', grid)
    assert.equal(writes.length, 2)
    assert.deepEqual(writes[0], writes[1])
    assert.deepEqual(Object.keys(writes[0]).sort(), ['event_type', 'occurred_at', 'presentation_id', 'subject_id', 'surface'])
    sender.record('detail_open', detail)
    sender.record('card_impression', detail)
    assert.equal(writes.length, 4)
  } finally { sender.clear() }
})

test('Terminal rejection and workspace teardown stop replay, including an in-flight send.', async () => {
  let attempts = 0
  let abort
  const sender = createObservationSender(async (_, signal) => {
    attempts++
    abort = signal
    if (attempts === 1) throw Object.assign(new Error('expired'), { status: 400 })
    return new Promise(resolve => signal.addEventListener('abort', resolve))
  })
  sender.record('detail_open', detail)
  await flushed()
  sender.retry()
  assert.equal(attempts, 1)
  sender.record('card_impression', detail)
  sender.retry()
  assert.equal(attempts, 2)
  sender.clear()
  assert.ok(abort.aborted)
  sender.retry()
  assert.equal(attempts, 2)
})

test('The dwell is continuous and resets on hidden tab, blur and intersection below 50%', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let report, seen = 0, focused = true
  const document = Object.assign(new EventTarget(), {
    body: {}, visibilityState: 'visible', hasFocus: () => focused, querySelectorAll: () => [],
  })
  const environment = {
    document, window: new EventTarget(),
    IntersectionObserver: class {
      constructor(callback) { report = ratio => callback([{ isIntersecting: true, intersectionRatio: ratio }]) }
      observe() {}
      disconnect() {}
      takeRecords() { return [] }
    },
    MutationObserver: class { observe() {} disconnect() {} },
  }
  const previous = Object.getOwnPropertyDescriptors(globalThis)
  Object.assign(globalThis, environment)
  const stop = observeCardVisibility({ isConnected: true }, () => seen++)
  try {
    report(0.49)
    t.mock.timers.tick(1500)
    report(0.5)
    t.mock.timers.tick(499)
    report(0.49)
    report(0.99)
    t.mock.timers.tick(499)
    document.visibilityState = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    t.mock.timers.tick(1000)
    document.visibilityState = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    t.mock.timers.tick(499)
    focused = false
    window.dispatchEvent(new Event('blur'))
    t.mock.timers.tick(1000)
    focused = true
    window.dispatchEvent(new Event('focus'))
    t.mock.timers.tick(499)
    assert.equal(seen, 0)
    t.mock.timers.tick(1)
    assert.equal(seen, 1)
    t.mock.timers.tick(1500)
    assert.equal(seen, 1)
  } finally {
    stop()
    for (const name of Object.keys(environment)) {
      if (previous[name]) Object.defineProperty(globalThis, name, previous[name])
      else delete globalThis[name]
    }
  }
})
