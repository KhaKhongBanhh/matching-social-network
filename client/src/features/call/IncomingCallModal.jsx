import React from 'react'
import Icon from '../../components/ui/Icon.jsx'
import Avatar from '../../components/ui/Avatar.jsx'

export default function IncomingCallModal({ callData, onAccept, onDecline }) {
  if (!callData) return null

  const callerName = callData.caller?.full_name || 'Người dùng Gần'
  const callerAvatar = callData.caller?.avatar_url
  const isVideo = callData.type === 'VIDEO'

  return (
    <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Cuộc gọi đến">
      <div className="incoming-call-card">
        <div className="incoming-avatar-wrapper">
          <div className="incoming-pulse-ring" />
          <div className="incoming-pulse-ring" />
          {callerAvatar ? (
            <img className="incoming-avatar" src={callerAvatar} alt={callerName} />
          ) : (
            <div className="incoming-avatar-placeholder">
              {callerName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <h3 className="incoming-call-name">{callerName}</h3>
        <p className="incoming-call-type">
          <Icon name={isVideo ? 'video' : 'phone'} size={18} />
          {isVideo ? 'Cuộc gọi video đến…' : 'Cuộc gọi thoại đến…'}
        </p>

        <div className="incoming-call-actions">
          <button
            type="button"
            className="call-action-btn"
            onClick={onDecline}
            title="Từ chối cuộc gọi"
          >
            <div className="call-action-icon decline">
              <Icon name="phoneOff" size={26} />
            </div>
            <span>Từ chối</span>
          </button>

          <button
            type="button"
            className="call-action-btn"
            onClick={onAccept}
            title="Trả lời cuộc gọi"
          >
            <div className="call-action-icon accept">
              <Icon name={isVideo ? 'video' : 'phone'} size={26} />
            </div>
            <span>Trả lời</span>
          </button>
        </div>
      </div>
    </div>
  )
}

