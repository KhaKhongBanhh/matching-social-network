import test from 'node:test'
import assert from 'node:assert/strict'
import { createCallPeer } from '../src/features/call/callPeer.js'

function fixture(options = {}) {
  const log = [], emitted = [], streams = [], states = [], errors = []
  let pc
  class Peer {
    constructor(configuration) { pc = this; this.configuration = configuration }
    addTrack(track) { log.push(track.kind) }
    async createOffer() { return { type: 'offer', sdp: 'offer' } }
    async createAnswer() { return { type: 'answer', sdp: 'answer' } }
    async setLocalDescription(sdp) { this.localDescription = sdp; log.push('local') }
    async setRemoteDescription(sdp) {
      await options.remoteGate
      this.remoteDescription = sdp; log.push('remote')
    }
    async addIceCandidate(candidate) {
      assert.ok(this.remoteDescription, 'ICE must wait for SDP')
      log.push(candidate.candidate)
      if (options.rejectIce) throw new Error('invalid ICE')
    }
    close() { log.push('closed') }
  }
  class Stream { tracks = []; addTrack(track) { this.tracks.push(track) } }
  const configuration = { iceServers: [{ urls: 'turn:example.org', username: 'temporary', credential: 'test' }] }
  const peer = createCallPeer({
    stream: { getTracks: () => [{ kind: 'audio' }, { kind: 'video' }] }, configuration,
    emit: (...data) => emitted.push(data), onStream: data => streams.push(data),
    onState: data => states.push(data), onError: error => errors.push(error), PeerConnection: Peer, Stream,
  })
  return { peer, pc, log, emitted, streams, states, errors, configuration }
}

test('early ICE survives until offer, TURN config and both local tracks reach peer', async () => {
  const f = fixture()
  assert.equal(f.pc.configuration, f.configuration)
  await f.peer.receive('ice_candidate', { candidate: { candidate: 'early' } })
  assert.deepEqual(f.log, ['audio', 'video'])
  await f.peer.receive('sdp_offer', { sdp: { type: 'offer' } })
  assert.deepEqual(f.log, ['audio', 'video', 'remote', 'early', 'local'])
  assert.equal(f.emitted[0][0], 'sdp_answer')
})

test('ICE arriving during remote SDP is serialized, not lost or applied too early', async () => {
  let release
  const f = fixture({ remoteGate: new Promise(done => { release = done }) })
  const offer = f.peer.receive('sdp_offer', { sdp: { type: 'offer' } })
  const candidate = f.peer.receive('ice_candidate', { candidate: { candidate: 'during' } })
  release()
  await Promise.all([offer, candidate])
  assert.deepEqual(f.log.slice(2), ['remote', 'local', 'during'])
  assert.equal(f.errors.length, 0)
})

test('caller sends offer, consumes answer, forwards ICE and reports transport state separately from tracks', async () => {
  const f = fixture()
  await f.peer.offer()
  assert.equal(f.emitted[0][0], 'sdp_offer')
  await f.peer.receive('sdp_answer', { sdp: { type: 'answer' } })
  f.pc.onicecandidate({ candidate: { candidate: 'local' } })
  assert.equal(f.emitted[1][0], 'ice_candidate')
  f.pc.ontrack({ streams: [{ id: 'remote' }] })
  assert.equal(f.streams[0].id, 'remote')
  assert.equal(f.states.length, 0)
  for (const state of ['connected', 'disconnected', 'failed']) {
    f.pc.connectionState = state; f.pc.onconnectionstatechange()
  }
  assert.deepEqual(f.states, ['connected', 'disconnected', 'failed'])
})

test('streamless remote audio and video use a shared media stream', () => {
  const f = fixture()
  f.pc.ontrack({ track: { kind: 'audio' }, streams: [] })
  f.pc.ontrack({ track: { kind: 'video' }, streams: [] })
  assert.equal(f.streams[0], f.streams[1])
  assert.equal(f.streams[0].tracks.length, 2)
})

test('closing during negotiation suppresses late answer and queued signals', async () => {
  let release
  const f = fixture({ remoteGate: new Promise(done => { release = done }) })
  const pending = f.peer.receive('sdp_offer', { sdp: { type: 'offer' } })
  await Promise.resolve()
  f.peer.close()
  release()
  await pending
  await f.peer.receive('ice_candidate', { candidate: { candidate: 'late' } })
  assert.deepEqual(f.emitted, [])
  assert.equal(f.pc.ontrack, null)
  assert.ok(!f.log.includes('late'))
})

test('ICE failure is visible to the caller', async () => {
  const f = fixture({ rejectIce: true })
  await f.peer.receive('sdp_answer', { sdp: { type: 'answer' } })
  await f.peer.receive('ice_candidate', { candidate: { candidate: 'bad' } })
  assert.equal(f.errors.length, 1)
})
