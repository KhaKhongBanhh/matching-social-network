import { useContext, useEffect, useEffectEvent, useRef, useState } from 'react'
import { CallContext } from './callContext.js'
import { MessageRealtimeContext } from '../messages/messageRealtimeContext.js'
import { useAuth } from '../auth/useAuth.js'
import {
  playIncomingRingTone,
  playOutgoingDialTone,
  stopCallSounds,
} from './callSound.js'
import IncomingCallModal from './IncomingCallModal.jsx'
import VideoCallModal from './VideoCallModal.jsx'
import './call.css'
import { createCallPeer } from './callPeer.js'

function captureCallMedia(type) {
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: type === 'VIDEO' ? {
      width: { ideal: 640 },
      height: { ideal: 360 },
      frameRate: { ideal: 24 },
    } : false,
  })
}

export default function CallProvider({ children }) {
  const { user, request } = useAuth()
  const realtime = useContext(MessageRealtimeContext)

  const [callState, setCallState] = useState('idle') // idle | calling | incoming | connecting | connected
  const [callData, setCallData] = useState(null)
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const [duration, setDuration] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')

  const peerConnectionRef = useRef(null)
  const localStreamRef = useRef(null)
  const rtcConfigRef = useRef(null)
  const connectionTimeoutRef = useRef(null)
  const closingTimeoutRef = useRef(null)
  const preparingRef = useRef(false)
  const endingRef = useRef(false)
  const generationRef = useRef(0)
  const callTimeoutRef = useRef(null)
  const timerIntervalRef = useRef(null)
  const callDataRef = useRef(null)
  const callStateRef = useRef('idle')

  // Keep refs in sync with state
  useEffect(() => {
    callDataRef.current = callData
  }, [callData])

  useEffect(() => {
    callStateRef.current = callState
  }, [callState])

  const startTimer = () => {
    if (timerIntervalRef.current) return
    setDuration(0)
    timerIntervalRef.current = setInterval(() => {
      setDuration(prev => prev + 1)
    }, 1000)
  }

  const cleanUp = () => {
    generationRef.current++
    preparingRef.current = false
    endingRef.current = false
    clearTimeout(connectionTimeoutRef.current)
    clearTimeout(closingTimeoutRef.current)
    connectionTimeoutRef.current = null
    stopCallSounds()
    if (callTimeoutRef.current) {
      clearTimeout(callTimeoutRef.current)
      callTimeoutRef.current = null
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        try { track.stop() } catch { /* Track or connection already closed. */ }
      })
      localStreamRef.current = null
    }
    if (peerConnectionRef.current) {
      try { peerConnectionRef.current.close() } catch { /* Track or connection already closed. */ }
      peerConnectionRef.current = null
    }
    rtcConfigRef.current = null
    setLocalStream(null)
    setRemoteStream(null)
    callDataRef.current = null
    setCallData(null)
    callStateRef.current = 'idle'
    setCallState('idle')
    setDuration(0)
    setIsMuted(false)
    setIsVideoOff(false)
    setStatusMessage('')
  }

  const endCall = (reason = '', notify = true) => {
    if (endingRef.current) return
    endingRef.current = true
    generationRef.current++
    preparingRef.current = false
    stopCallSounds()
    const data = callDataRef.current
    if (data && notify) {
      realtime?.emitCall('call_end', {
        conversation_id: data.conversationId,
        call_id: data.callId,
      })
      request(`/v1/calls/${data.callId}/end`, {
        method: 'PUT',
        auth: true,
      }).catch(() => {})
    }
    clearTimeout(callTimeoutRef.current)
    clearTimeout(connectionTimeoutRef.current)
    clearTimeout(closingTimeoutRef.current)
    peerConnectionRef.current?.close()
    peerConnectionRef.current = null
    localStreamRef.current?.getTracks().forEach(track => track.stop())
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    timerIntervalRef.current = null
    if (reason) {
      setStatusMessage(reason)
      closingTimeoutRef.current = setTimeout(cleanUp, 3500)
    } else {
      cleanUp()
    }
  }

  const waitForConnection = (milliseconds = 30000) => {
    clearTimeout(connectionTimeoutRef.current)
    connectionTimeoutRef.current = setTimeout(() => {
      endCall('Không kết nối được âm thanh/video. Bạn hãy thử gọi lại hoặc đổi mạng.')
    }, milliseconds)
  }

  const createPeerConnection = (stream) => {
    peerConnectionRef.current?.close()
    const active = callDataRef.current
    const peer = createCallPeer({
      stream,
      configuration: rtcConfigRef.current,
      emit: (event, payload) => {
        if (callDataRef.current !== active) return
        realtime?.emitCall(event, {
          conversation_id: active.conversationId, call_id: active.callId, ...payload,
        })
      },
      onStream: received => {
        if (callDataRef.current === active) setRemoteStream(received)
      },
      onState: state => {
        if (callDataRef.current !== active) return
        if (state === 'connected') {
          clearTimeout(connectionTimeoutRef.current)
          setStatusMessage('')
          callStateRef.current = 'connected'
          setCallState('connected')
          startTimer()
        } else if (state === 'disconnected') {
          setStatusMessage('Kết nối bị gián đoạn, đang chờ kết nối lại…')
          waitForConnection(15000)
        } else if (state === 'failed') {
          endCall('Không kết nối được âm thanh/video. Bạn hãy thử gọi lại hoặc đổi mạng.')
        }
      },
      onError: error => {
        console.warn('Call negotiation failed:', error.name)
        if (callDataRef.current === active) endCall('Không thiết lập được cuộc gọi. Bạn hãy thử lại.')
      },
    })
    peerConnectionRef.current = peer
    waitForConnection()
    return peer
  }

  // ===== SOCKET EVENT LISTENER =====
  const receiveCallEvent = useEffectEvent((event, data) => {
      if (event !== 'incoming_call') {
        const active = callDataRef.current
        if (!active || data?.conversation_id !== active.conversationId || data?.call_id !== active.callId) return
        if (['sdp_offer', 'sdp_answer', 'ice_candidate'].includes(event) && !['connecting', 'connected'].includes(callStateRef.current)) return
      }
      switch (event) {
        case 'incoming_call': {
          // If already in call, reject as busy
          if (callStateRef.current !== 'idle' || preparingRef.current) {
            realtime.emitCall('call_decline', {
              conversation_id: data.conversation_id,
              call_id: data.call_id,
            })
            return
          }

          const info = {
            callId: data.call_id,
            conversationId: data.conversation_id,
            type: data.type || 'VIDEO',
            caller: data.caller,
            recipient: user,
            isInitiator: false,
          }
          callDataRef.current = info
          setCallData(info)
          callStateRef.current = 'incoming'
          setCallState('incoming')
          playIncomingRingTone()
          break
        }

        case 'call_answered': {
          if (callStateRef.current === 'calling' && callDataRef.current?.isInitiator) {
            stopCallSounds()
            if (callTimeoutRef.current) {
              clearTimeout(callTimeoutRef.current)
              callTimeoutRef.current = null
            }
            callStateRef.current = 'connecting'
            setCallState('connecting')

            // Caller initializes peer connection and sends offer
            const pc = createPeerConnection(localStreamRef.current)
            pc.offer()
          }
          break
        }

        case 'call_declined': {
          endCall('Người nhận đã từ chối cuộc gọi.', false)
          break
        }

        case 'call_ended': {
          endCall('Cuộc gọi đã kết thúc.', false)
          break
        }

        case 'sdp_offer':
        case 'sdp_answer':
        case 'ice_candidate': {
          peerConnectionRef.current?.receive(event, data)
          break
        }

        default:
          break
      }
  })

  useEffect(() => realtime?.listenCall?.((event, data) => receiveCallEvent(event, data)), [realtime])

  // ===== CALL ACTIONS =====
  const startCall = async ({ conversationId, recipient, type = 'VIDEO' }) => {
    if (callStateRef.current !== 'idle' || preparingRef.current) return
    preparingRef.current = true
    const generation = generationRef.current
    try {
      const config = await request('/v1/calls/ice-config', { auth: true })
      if (generation !== generationRef.current) return
      rtcConfigRef.current = config.data
      // 1. Media
      const stream = await captureCallMedia(type)
      if (generation !== generationRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      setLocalStream(stream)
      localStreamRef.current = stream

      // 2. API to create call and broadcast incoming_call
      const res = await request(`/v1/conversations/${conversationId}/calls`, {
        method: 'POST',
        auth: true,
        body: {
          type,
          participant_ids: [recipient.user_id],
        },
      })

      if (generation !== generationRef.current) return
      const callId = res.data.call_id

      // 3. Join room
      realtime?.emitCall('call_join', { conversation_id: conversationId })

      // 4. Update state
      const info = {
        callId,
        conversationId,
        type,
        caller: user,
        recipient,
        isInitiator: true,
      }
      callDataRef.current = info
      setCallData(info)
      callStateRef.current = 'calling'
      setCallState('calling')
      preparingRef.current = false
      playOutgoingDialTone()

      // 5. 45s timeout
      callTimeoutRef.current = setTimeout(() => {
        endCall('Không có phản hồi từ người nhận.')
      }, 45000)
    } catch (err) {
      if (generation !== generationRef.current) return
      console.error('startCall error:', err)
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        alert('Vui lòng cấp quyền truy cập Camera và Micro để thực hiện cuộc gọi.')
      } else {
        alert('Không thể bắt đầu cuộc gọi: ' + (err.message || 'Lỗi thiết bị'))
      }
      cleanUp()
    }
  }

  const answerCall = async () => {
    stopCallSounds()
    const data = callDataRef.current
    if (!data || preparingRef.current) return
    preparingRef.current = true
    const generation = generationRef.current

    try {
      const config = await request('/v1/calls/ice-config', { auth: true })
      if (generation !== generationRef.current) return
      rtcConfigRef.current = config.data
      const stream = await captureCallMedia(data.type)
      if (generation !== generationRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      setLocalStream(stream)
      localStreamRef.current = stream

      // Be ready for the caller's first SDP/ICE before broadcasting the answer.
      createPeerConnection(stream)
      callStateRef.current = 'connecting'
      setCallState('connecting')
      preparingRef.current = false

      realtime?.emitCall('call_join', { conversation_id: data.conversationId })
      realtime?.emitCall('call_answer', {
        conversation_id: data.conversationId,
        call_id: data.callId,
      })

      request(`/v1/calls/${data.callId}`, {
        method: 'PUT',
        auth: true,
        body: { status: 'ANSWERED' },
      }).catch(() => {})

    } catch (err) {
      if (generation !== generationRef.current) return
      console.error('answerCall error:', err)
      if (err.name === 'NotAllowedError') {
        alert('Vui lòng cấp quyền truy cập Camera và Micro để trả lời cuộc gọi.')
      } else {
        alert('Không thể trả lời cuộc gọi: ' + (err.message || 'Lỗi kết nối'))
      }
      declineCall()
    }
  }

  const declineCall = () => {
    stopCallSounds()
    const data = callDataRef.current
    if (data) {
      realtime?.emitCall('call_decline', {
        conversation_id: data.conversationId,
        call_id: data.callId,
      })
      request(`/v1/calls/${data.callId}`, {
        method: 'PUT',
        auth: true,
        body: { status: 'DECLINED' },
      }).catch(() => {})
    }
    cleanUp()
  }

  const endActiveCall = useEffectEvent(() => {
    if (callDataRef.current || localStreamRef.current) endCall()
  })
  useEffect(() => {
    const onUnload = () => endActiveCall()
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      endActiveCall()
    }
  }, [])

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled
        setIsMuted(!audioTrack.enabled)
      }
    }
  }

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled
        setIsVideoOff(!videoTrack.enabled)
      }
    }
  }

  const contextValue = {
    callState,
    callData,
    localStream,
    remoteStream,
    isMuted,
    isVideoOff,
    duration,
    statusMessage,
    startCall,
    answerCall,
    declineCall,
    endCall,
    toggleMute,
    toggleVideo,
  }

  return (
    <CallContext.Provider value={contextValue}>
      {children}

      {/* Incoming Call Popup Modal */}
      {callState === 'incoming' && (
        <IncomingCallModal
          callData={callData}
          onAccept={answerCall}
          onDecline={declineCall}
        />
      )}

      {/* Video Call Modal (Calling & Connected) */}
      {(['calling', 'connecting', 'connected'].includes(callState)) && (
        <VideoCallModal
          callState={callState}
          callData={callData}
          localStream={localStream}
          remoteStream={remoteStream}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          duration={duration}
          statusMessage={statusMessage}
          onToggleMute={toggleMute}
          onToggleVideo={toggleVideo}
          onEndCall={endCall}
        />
      )}
    </CallContext.Provider>
  )
}

