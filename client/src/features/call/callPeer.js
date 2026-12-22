// Serialize SDP and trickled ICE: signaling can arrive while setRemoteDescription awaits.
export function createCallPeer({ stream, configuration, emit, onStream, onState, onError,
  PeerConnection = globalThis.RTCPeerConnection, Stream = globalThis.MediaStream }) {
  const pc = new PeerConnection(configuration)
  const incoming = new Stream()
  const candidates = []
  let closed = false
  let operations = Promise.resolve()
  stream.getTracks().forEach(track => pc.addTrack(track, stream))

  const enqueue = work => {
    operations = operations.then(async () => { if (!closed) await work() }).catch(error => {
      if (!closed) onError(error)
    })
    return operations
  }
  pc.ontrack = event => {
    if (closed) return
    if (event.streams?.[0]) onStream(event.streams[0])
    else {
      incoming.addTrack(event.track)
      onStream(incoming)
    }
  }
  pc.onicecandidate = event => {
    if (!closed && event.candidate) emit('ice_candidate', { candidate: event.candidate })
  }
  pc.onconnectionstatechange = () => { if (!closed) onState(pc.connectionState) }

  return {
    offer: () => enqueue(async () => {
      await pc.setLocalDescription(await pc.createOffer())
      if (!closed) emit('sdp_offer', { sdp: pc.localDescription })
    }),
    receive: (event, data) => enqueue(async () => {
      if (event === 'ice_candidate') {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate)
        else candidates.push(data.candidate)
        return
      }
      await pc.setRemoteDescription(data.sdp)
      if (closed) return
      while (candidates.length) await pc.addIceCandidate(candidates.shift())
      if (event === 'sdp_offer') {
        await pc.setLocalDescription(await pc.createAnswer())
        if (!closed) emit('sdp_answer', { sdp: pc.localDescription })
      }
    }),
    close() {
      closed = true
      candidates.length = 0
      pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null
      pc.close()
    },
  }
}
