import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

export default function VideoCallModal({
  callState,
  callData,
  localStream,
  remoteStream,
  isMuted,
  isVideoOff,
  duration,
  statusMessage,
  onToggleMute,
  onToggleVideo,
  onEndCall,
}) {
  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const [playbackBlocked, setPlaybackBlocked] = useState(false)

  // Attach local stream to local video element
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream || null
    }
  }, [localStream, callState, isVideoOff])

  // Attach remote stream to remote video element
  useEffect(() => {
    const video = remoteVideoRef.current
    let active = true
    if (video) {
      video.srcObject = remoteStream || null
      if (remoteStream) video.play().then(() => {
        if (active) setPlaybackBlocked(false)
      }).catch(() => {
        if (active) setPlaybackBlocked(true)
      })
    }
    return () => { active = false }
  }, [remoteStream, callState])

  if (callState === 'idle') return null

  const otherPerson = callData?.isInitiator ? callData?.recipient : callData?.caller
  const otherName = otherPerson?.full_name || 'Người dùng Gần'
  const otherAvatar = otherPerson?.avatar_url
  const isVideo = callData?.type === 'VIDEO'

  return (
    <div className="video-call-fullscreen" role="dialog" aria-modal="true" aria-label="Cuộc gọi video">
      {/* Status Toast */}
      {statusMessage && (
        <div className="call-status-toast" role="status">
          {statusMessage}
        </div>
      )}

      {/* Header Bar */}
      <div className="video-call-header">
        <div className="video-call-user-info">
          <h3>{otherName}</h3>
          {callState === 'connected' && (
            <div className="video-call-timer">
              {formatDuration(duration)}
            </div>
          )}
        </div>
      </div>

      {/* Main Call View */}
      {callState === 'calling' ? (
        <div className="video-call-status-overlay">
          <div className="calling-pulse-avatar">
            <div className="incoming-pulse-ring" />
            <div className="incoming-pulse-ring" />
            {otherAvatar ? (
              <img className="calling-avatar-img" src={otherAvatar} alt={otherName} />
            ) : (
              <div className="calling-avatar-placeholder">
                {otherName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <h2 className="calling-title">{otherName}</h2>
          <p className="calling-subtitle">Đang đổ chuông…</p>
        </div>
      ) : (
        <div className="video-call-stage">
          {remoteStream && (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="remote-video-element"
            />
          )}
          {(!remoteStream || callState === 'connecting') && (
            <div className="remote-video-placeholder">
              {otherAvatar ? (
                <img className="placeholder-avatar" src={otherAvatar} alt={otherName} />
              ) : (
                <div className="placeholder-avatar">
                  {otherName.charAt(0).toUpperCase()}
                </div>
              )}
              <p role="status">{callState === 'connecting' ? 'Đang kết nối âm thanh và hình ảnh…' : 'Đang chờ tín hiệu từ bên kia…'}</p>
            </div>
          )}
        </div>
      )}

      {playbackBlocked && remoteStream && (
        <button className="call-status-toast" onClick={() => {
          remoteVideoRef.current?.play().then(() => setPlaybackBlocked(false)).catch(() => {})
        }}>Chạm để nghe và xem cuộc gọi</button>
      )}

      {/* Local Video Picture-in-Picture (PiP) */}
      <div className="local-video-pip" title="Camera của bạn">
        {isVideoOff ? (
          <div className="local-video-off">
            <Icon name="videoOff" size={24} />
            <span>Camera tắt</span>
          </div>
        ) : (
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="local-video-element"
          />
        )}
      </div>

      {/* Bottom Floating Control Bar */}
      <div className="video-call-controls">
        <button
          type="button"
          className={`control-btn ${isMuted ? 'is-muted' : ''}`}
          onClick={onToggleMute}
          title={isMuted ? 'Bật micro' : 'Tắt micro'}
          aria-label={isMuted ? 'Bật micro' : 'Tắt micro'}
        >
          <Icon name={isMuted ? 'micOff' : 'mic'} size={24} />
        </button>

        {isVideo && (
          <button
            type="button"
            className={`control-btn ${isVideoOff ? 'is-disabled' : ''}`}
            onClick={onToggleVideo}
            title={isVideoOff ? 'Bật camera' : 'Tắt camera'}
            aria-label={isVideoOff ? 'Bật camera' : 'Tắt camera'}
          >
            <Icon name={isVideoOff ? 'videoOff' : 'video'} size={24} />
          </button>
        )}

        <button
          type="button"
          className="control-btn btn-hangup"
          onClick={() => onEndCall()}
          title="Kết thúc cuộc gọi"
          aria-label="Kết thúc cuộc gọi"
        >
          <Icon name="phoneOff" size={26} />
        </button>
      </div>
    </div>
  )
}

