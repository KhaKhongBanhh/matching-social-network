import { validateAttachments } from './messageAttachments.js'
export const textLength = content => [...content].length
export function validateText(content) {
  if (!content.trim()) return 'Nhập nội dung tin nhắn.'
  if (textLength(content.trim()) > 5000) return 'Tin nhắn tối đa 5.000 ký tự.'
  return null
}
export function shouldSendOnEnter(event) {
  return event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey
    && !event.isComposing && !event.nativeEvent?.isComposing && event.keyCode !== 229
}

export function createMessageSender(service, id, userId, draft, makeKey = () => crypto.randomUUID()) {
  let active = true, controller = null
  const current = (job, pending) => active && controller === job && !job.signal.aborted && draft.getSnapshot().pending === pending
  function confirmed(message, pending) {
    const state = draft.getSnapshot()
    let notice = 'Đã gửi tin nhắn.'
    if (message?.moderation_status === 'BLOCKED' || message?.moderation_label === 'LABEL_2') {
      notice = '⚠️ Cảnh báo AI: Tin nhắn của bạn bị gắn cờ vi phạm nghiêm trọng (Ngôn từ căm thù/đe dọa).'
    } else if (message?.moderation_status === 'FLAGGED' || message?.moderation_label === 'LABEL_1') {
      notice = '⚠️ Chú ý: AI phát hiện tin nhắn có thể chứa từ ngữ độc hại/nhạy cảm.'
    }
    draft.set({ content: state.content === pending.draftContent ? '' : state.content, files: [], pending: null, phase: 'idle', error: null, notice })
    return message
  }
  async function run(check = false) {
    if (!active || controller) return null
    let state = draft.getSnapshot(), pending = state.pending
    if (!pending) {
      if (check) return null
      const files = state.files || []
      const error = files.length ? validateAttachments(files) || (textLength(state.content.trim()) > 5000 ? 'Tin nhắn tối đa 5.000 ký tự.' : null) : validateText(state.content)
      if (error) { draft.set({ error, notice: null }); return null }
      pending = { key: makeKey(), content: state.content.trim(), draftContent: state.content, files: [...files] }
    } else if (!check && state.phase !== 'retryable') return null
    const job = new AbortController()
    controller = job
    draft.set({ pending, phase: check ? 'checking' : 'sending', error: null, notice: null })
    try {
      const message = check ? await service.lookup(id, userId, pending, job.signal) : await service.send(id, userId, pending, job.signal)
      if (!current(job, pending)) return null
      if (message) return confirmed(message, pending)
      draft.set({ phase: 'retryable', error: 'Chưa tìm thấy tin đã gửi. Bạn có thể gửi lại cùng tin một cách an toàn.' })
    } catch (error) {
      if (!current(job, pending)) return null
      const rejected = !check && ([400, 401, 403, 404, 413].includes(error.status) || error.code === 'RETRY_REQUIRED')
      draft.set({ pending: rejected ? null : pending, phase: rejected ? 'idle' : 'uncertain',
        error: rejected ? error.message || 'Chưa gửi được tin nhắn.' : 'Chưa xác nhận đã gửi. Hãy kiểm tra lại trước khi tiếp tục.' })
    } finally { if (controller === job) controller = null }
    return null
  }
  return {
    send: () => run(), check: () => run(true), activate: () => { active = true },
    dispose() {
      active = false
      const state = draft.getSnapshot()
      if (controller && state.pending) draft.set({ phase: 'uncertain', error: 'Lần gửi trước chưa được xác nhận. Hãy kiểm tra lại.' })
      controller?.abort(); controller = null
    },
  }
}
