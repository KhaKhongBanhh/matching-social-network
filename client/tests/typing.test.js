import test from 'node:test'
import assert from 'node:assert/strict'
import { createTypingState, createTypingSender } from '../src/features/messages/typingState.js'
function clock() {
  let time = 0, key = 0
  const timers = new Map()
  return { now: () => time, schedule: (fn, delay) => { timers.set(++key, { fn, at: time + delay }); return key }, cancel: id => timers.delete(id),
    advance(value) { time += value; for (const [id, timer] of [...timers]) if (timer.at <= time) { timers.delete(id); timer.fn() } } }
}
const event = { conversation_id: 'c', user_id: 'u', lease_id: 'one', expires_in_ms: 5000 }
test('leases aggregate tabs and expire without a stop event', () => {
  const time = clock(), state = createTypingState(time.now, time.schedule, time.cancel)
  state.receive(event, true); state.receive({ ...event, lease_id: 'two' }, true)
  assert.deepEqual(state.users('c'), ['u'])
  state.receive(event, false); assert.deepEqual(state.users('c'), ['u'])
  time.advance(5001); assert.deepEqual(state.users('c'), [])
})
test('typing is scoped to conversation and clears on disconnect/dispose', () => {
  const time = clock(), state = createTypingState(time.now, time.schedule, time.cancel)
  state.receive(event, true); state.receive({ ...event, conversation_id: 'other', user_id: 'v' }, true)
  assert.deepEqual(state.users('c'), ['u']); assert.deepEqual(state.users('other'), ['v'])
  state.clear(); assert.deepEqual(state.users('c'), []); time.advance(9999); assert.deepEqual(state.users('other'), [])
})
test('keystrokes throttle start, refresh on later typing and stop after inactivity', () => {
  const time = clock(), calls = [], sender = createTypingSender({ typing: (...args) => calls.push(args) }, 'c', time.now, time.schedule, time.cancel)
  sender.input('a'); sender.input('ab'); assert.deepEqual(calls, [['c', true]])
  time.advance(1600); sender.input('abc'); assert.equal(calls.length, 2)
  time.advance(3000); assert.deepEqual(calls.at(-1), ['c', false])
})
test('empty input, sending and leaving stop only this sender lease', () => {
  const time = clock(), calls = [], sender = createTypingSender({ typing: (...args) => calls.push(args) }, 'c', time.now, time.schedule, time.cancel)
  sender.input('text'); sender.input(' '); sender.stop(); assert.deepEqual(calls, [['c', true], ['c', false]])
  sender.input('again'); sender.stop(); time.advance(9999); assert.equal(calls.length, 4)
})

test('a stale stop from a previous conversation cannot erase the current lease', () => {
  const time = clock(), state = createTypingState(time.now, time.schedule, time.cancel)
  state.receive(event, true)
  state.receive({ ...event, conversation_id: 'new' }, true)
  state.receive(event, false)
  assert.deepEqual(state.users('new'), ['u']); state.clear()
})
