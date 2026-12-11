import { useEffect, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { aiRag } from '../../services/aiRagService.js'

export default function AiGraphRagPanel({ targetUserId }) {
  const [state, setState] = useState({ targetId: null, data: null, loading: false })

  useEffect(() => {
    if (!targetUserId) return
    const controller = new AbortController()
    setState(prev => ({ targetId: targetUserId, data: prev.targetId === targetUserId ? prev.data : null, loading: true }))

    aiRag.getInsight(targetUserId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ targetId: targetUserId, data, loading: false })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ targetId: targetUserId, data: null, loading: false })
        }
      })

    return () => controller.abort()
  }, [targetUserId])

  if (!targetUserId) return null
  if (state.loading && !state.data) {
    return (
      <section className="dating-ai-rag dating-ai-rag--loading" aria-label="Đang phân tích AI GraphRAG">
        <div className="dating-ai-rag-head">
          <Icon name="spark" size={16} />
          <span>Đang tổng hợp đồ thị Neo4j & AI GraphRAG…</span>
        </div>
      </section>
    )
  }

  const insight = state.data
  if (!insight) return null

  const trustClass = insight.trustScore >= 85
    ? 'is-high'
    : insight.trustScore >= 70
      ? 'is-medium'
      : 'is-low'

  return (
    <section className="dating-ai-rag" aria-label="Phân tích AI GraphRAG và Độ tin cậy">
      <div className="dating-ai-rag-head">
        <div className="dating-ai-rag-title">
          <Icon name="spark" size={16} />
          <strong>Gợi ý từ AI GraphRAG & Neo4j</strong>
        </div>
        <div className="dating-ai-rag-badges">
          <span className="dating-ai-pill dating-ai-pill--match" title="Điểm kết hợp E5 Bio + Neo4j Graph + Trust Score">
            Tương hợp {insight.hybridScore}%
          </span>
          <span className={`dating-ai-pill dating-ai-pill--trust ${trustClass}`} title={insight.trustBadge}>
            <Icon name="shield" size={13} /> Tin cậy {insight.trustScore}/100
          </span>
        </div>
      </div>

      <p className="dating-ai-rag-summary">{insight.summary}</p>

      {insight.highlights.length > 0 && (
        <ul className="dating-ai-rag-highlights" aria-label="Điểm chung trên đồ thị">
          {insight.highlights.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
