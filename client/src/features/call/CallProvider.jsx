import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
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

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
}

export default function CallProvider({ children }) {
  const { user, request } = useAuth()
  const realtime = useContext(MessageRealtimeContext)

  const [callState, setCallState] = useState('idle') // 'idle' | 'calling' | 'incoming' | 'connected'
  const [callData, setCallData] = useState(null)
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const [duration, setDuration] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')

  const peerConnectionRef = useRef(null)
  const localStreamRef = useRef(null)
  const pendingCandidatesRef = useRef([])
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
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    setDuration(0)
    timerIntervalRef.current = setInterval(() => {
      setDuration(prev => prev + 1)
    }, 1000)
  }

  const cleanUp = () => {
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
        try { track.stop() } catch {}
      })
      localStreamRef.current = null
    }
    if (peerConnectionRef.current) {
      try { peerConnectionRef.current.close() } catch {}
      peerConnectionRef.current = null
    }
    pendingCandidatesRef.current = []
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

  const createPeerConnection = (stream) => {
    if (peerConnectionRef.current) {
      try { peerConnectionRef.current.close() } catch {}
    }

    const pc = new RTCPeerConnection(RTC_CONFIG)
    peerConnectionRef.current = pc
    pendingCandidatesRef.current = []

    if (stream) {
      stream.getTracks().forEach(track => {
        pc.addTrack(track, stream)
      })
    }

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0])
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && callDataRef.current?.conversationId) {
        realtime?.emitCall('ice_candidate', {
          conversation_id: callDataRef.current.conversationId,
          candidate: event.candidate,
        })
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        console.warn('WebRTC peer connection state:', pc.connectionState)
      }
    }

    return pc
  }

  const initiateOffer = async (pc, conversationId) => {
    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      })
      await pc.setLocalDescription(offer)
      realtime?.emitCall('sdp_offer', {
        conversation_id: conversationId,
        sdp: offer,
      })
    } catch (err) {
      console.error('Error creating SDP offer:', err)
    }
  }

  const handleOffer = async (sdp, conversationId) => {
    try {
      let pc = peerConnectionRef.current
      if (!pc) {
        pc = createPeerConnection(localStreamRef.current)
      }
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))

      while (pendingCandidatesRef.current.length > 0) {
        const candidate = pendingCandidatesRef.current.shift()
        await pc.addIceCandidate(candidate).catch(() => {})
      }

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      realtime?.emitCall('sdp_answer', {
        conversation_id: conversationId,
        sdp: answer,
      })
    } catch (err) {
      console.error('Error handling SDP offer:', err)
    }
  }

  const handleAnswer = async (sdp) => {
    try {
      const pc = peerConnectionRef.current
      if (!pc) return
      await pc.setRemoteDescription(new RTCSessionDescription(sdp))

      while (pendingCandidatesRef.current.length > 0) {
        const candidate = pendingCandidatesRef.current.shift()
        await pc.addIceCandidate(candidate).catch(() => {})
      }
    } catch (err) {
      console.error('Error handling SDP answer:', err)
    }
  }

  const handleRemoteIceCandidate = async (candidate) => {
    try {
      const pc = peerConnectionRef.current
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {})
      } else {
        pendingCandidatesRef.current.push(new RTCIceCandidate(candidate))
      }
    } catch (err) {
      console.error('Error adding ICE candidate:', err)
    }
  }

  // ===== SOCKET EVENT LISTENER =====
  useEffect(() => {
    if (!realtime?.listenCall) return

    const unsubscribe = realtime.listenCall((event, data) => {
      switch (event) {
        case 'incoming_call': {
          // If already in call, reject as busy
          if (callStateRef.current !== 'idle') {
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
            callStateRef.current = 'connected'
            setCallState('connected')
            startTimer()

            // Caller initializes peer connection and sends offer
            const pc = createPeerConnection(localStreamRef.current)
            initiateOffer(pc, callDataRef.current.conversationId)
          }
          break
        }

        case 'call_declined': {
          stopCallSounds()
          setStatusMessage('Người nhận đã từ chối cuộc gọi.')
          setTimeout(() => {
            cleanUp()
          }, 1800)
          break
        }

        case 'call_ended': {
          stopCallSounds()
          setStatusMessage('Cuộc gọi đã kết thúc.')
          setTimeout(() => {
            cleanUp()
          }, 1500)
          break
        }

        case 'sdp_offer': {
          if (data?.sdp) {
            handleOffer(data.sdp, callDataRef.current?.conversationId)
          }
          break
        }

        case 'sdp_answer': {
          if (data?.sdp) {
            handleAnswer(data.sdp)
          }
          break
        }

        case 'ice_candidate': {
          if (data?.candidate) {
            handleRemoteIceCandidate(data.candidate)
          }
          break
        }

        default:
          break
      }
    })

    return () => {
      unsubscribe()
    }
  }, [realtime, user])

  // ===== TAB UNLOAD CLEANUP =====
  useEffect(() => {
    const handleUnload = () => {
      if (callStateRef.current !== 'idle') {
        endCall()
      }
    }
    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)
  }, [])

  // ===== CALL ACTIONS =====
  const startCall = async ({ conversationId, recipient, type = 'VIDEO' }) => {
    try {
      // 1. Media
      const stream = await navigator.mediaDevices.getUserMedia({
        video: type === 'VIDEO',
        audio: true,
      })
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
      playOutgoingDialTone()

      // 5. 45s timeout
      callTimeoutRef.current = setTimeout(() => {
        endCall('Không có phản hồi từ người nhận.')
      }, 45000)
    } catch (err) {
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
    if (!data) return

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: data.type === 'VIDEO',
        audio: true,
      })
      setLocalStream(stream)
      localStreamRef.current = stream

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

      createPeerConnection(stream)

      callStateRef.current = 'connected'
      setCallState('connected')
      startTimer()
    } catch (err) {
      console.error('answerCall error:', err)
      if (err.name === 'NotAllowedError') {
        alert('Vui lòng cấp quyền truy cập Camera và Micro để trả lời cuộc gọi.')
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

  const endCall = (reason = '') => {
    stopCallSounds()
    const data = callDataRef.current
    if (data) {
      realtime?.emitCall('call_end', {
        conversation_id: data.conversationId,
        call_id: data.callId,
      })
      request(`/v1/calls/${data.callId}/end`, {
        method: 'PUT',
        auth: true,
      }).catch(() => {})
    }
    if (reason) {
      setStatusMessage(reason)
      setTimeout(() => {
        cleanUp()
      }, 1500)
    } else {
      cleanUp()
    }
  }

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
      {(callState === 'calling' || callState === 'connected') && (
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

