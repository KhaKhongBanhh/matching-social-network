import { useEffect, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { aiRag } from '../../services/aiRagService.js'

export default function AiIcebreakerBar({ targetUserId, targetName, isEmptyThread, onSelectText }) {
  const [open, setOpen] = useState(Boolean(isEmptyThread))
  const [state, setState] = useState({ loading: false, data: null, targetId: null })

  useEffect(() => {
    setOpen(Boolean(isEmptyThread))
  }, [targetUserId, isEmptyThread])

  useEffect(() => {
    if (!open || !targetUserId) return
    if (state.targetId === targetUserId && state.data) return
    const controller = new AbortController()
    setState({ loading: true, data: null, targetId: targetUserId })

    aiRag.getIcebreakers(targetUserId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ loading: false, data, targetId: targetUserId })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ loading: false, data: null, targetId: targetUserId })
        }
      })

    return () => controller.abort()
  }, [open, targetUserId, state.targetId, state.data])

  if (!targetUserId) return null

  return (
    <div className="ai-icebreaker-bar">
      <div className="ai-icebreaker-toolbar">
        <button
          type="button"
          className={`ai-icebreaker-toggle${open ? ' is-open' : ''}`}
          onClick={() => setOpen(v => !v)}
          aria-expanded={open}
        >
          <Icon name="spark" size={14} />
          <span>{open ? 'Ẩn gợi ý mở lời AI' : `✨ Gợi ý mở lời với ${targetName || 'người ấy'} (AI RAG)`}</span>
        </button>

        {state.data && (
          <span className="ai-icebreaker-trust" title={state.data.trustBadge}>
            <Icon name="shield" size={13} /> Độ tin cậy AI: {state.data.trustScore}/100
          </span>
        )}
      </div>

      {open && (
        <div className="ai-icebreaker-panel" role="region" aria-label="Gợi ý câu mở đầu từ AI GraphRAG">
          {state.loading ? (
            <p className="ai-icebreaker-loading">Đang truy vấn điểm chung từ Neo4j & tạo gợi ý mở lời…</p>
          ) : state.data?.icebreakers?.length ? (
            <>
              {state.data.sharedInterests.length > 0 && (
                <p className="ai-icebreaker-context">
                  Điểm chung đồ thị: <strong>{state.data.sharedInterests.slice(0, 3).join(', ')}</strong>
                </p>
              )}
              <div className="ai-icebreaker-chips">
                {state.data.icebreakers.map((sentence, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="ai-icebreaker-chip"
                    onClick={() => onSelectText(sentence)}
                  >
                    {sentence}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="ai-icebreaker-loading">Chưa có gợi ý mới cho cuộc trò chuyện này.</p>
          )}
        </div>
      )}
    </div>
  )
}
