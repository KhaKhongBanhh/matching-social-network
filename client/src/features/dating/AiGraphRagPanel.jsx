import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { aiRag } from '../../services/aiRagService.js'

export default function AiGraphRagPanel({ targetUserId, discovery }) {
  const explanation = useRef(null)
  const [state, setState] = useState({ targetId: null, data: null })

  useEffect(() => {
    if (!targetUserId) return
    const controller = new AbortController()

    aiRag.getInsight(targetUserId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setState({ targetId: targetUserId, data })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ targetId: targetUserId, data: null })
        }
      })

    return () => controller.abort()
  }, [targetUserId])

  if (!targetUserId) return null
  if (state.targetId !== targetUserId) {
    return (
      <section className="dating-ai-rag dating-ai-rag--loading" aria-label="Đang phân tích AI GraphRAG">
        <div className="dating-ai-rag-head">
          <Icon name="spark" size={16} />
          <span>Đang tìm điểm chung…</span>
        </div>
      </section>
    )
  }

  const insight = state.data
  if (!insight) return null

  if (discovery) {
    const shared = insight.sharedInterests.filter(Boolean)
    return <section className="dating-insight" aria-label="Mức độ tương hợp">
      <div className="dating-insight-row">
        <button className="dating-insight-jump" type="button" onClick={() => {
          explanation.current.focus({ preventScroll: true })
          explanation.current.scrollIntoView({ block: 'center' })
        }}>
          <Icon name="spark" size={16} />{insight.hybridScore}% tương hợp <Icon name="chevron" size={15} />
        </button>
        <strong className="dating-score" style={{ '--score': insight.hybridScore + '%' }}>{insight.hybridScore}%</strong>
        <div>
          <h4>{shared.length ? 'Điểm chung của hai bạn' : 'Mức độ tương hợp'}</h4>
          <p>{shared.length ? 'Cùng thích ' + shared.join(', ') : insight.summary}</p>
        </div>
      </div>
      <details>
        <summary ref={explanation}><Icon name="spark" size={17} /> Vì sao Gần gợi ý? <Icon name="chevron" size={16} /></summary>
        {shared.length > 0 && <p>{insight.summary}</p>}
        {insight.highlights.length > 0 && <ul>{insight.highlights.map((text, index) => <li key={index}>{text}</li>)}</ul>}
        <p>Tin cậy {insight.trustScore}/100 · {insight.trustBadge}</p>
      </details>
    </section>
  }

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
