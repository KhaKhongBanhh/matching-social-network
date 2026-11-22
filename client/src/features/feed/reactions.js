export const REACTIONS = Object.freeze([
  { type: 'LIKE', label: 'Thích', emoji: '👍', color: '#3978c6' },
  { type: 'LOVE', label: 'Yêu thích', emoji: '❤️', color: '#d64264' },
  { type: 'HAHA', label: 'Haha', emoji: '😆', color: '#986916' },
  { type: 'WOW', label: 'Wow', emoji: '😮', color: '#986916' },
  { type: 'SAD', label: 'Buồn', emoji: '😢', color: '#986916' },
  { type: 'ANGRY', label: 'Phẫn nộ', emoji: '😠', color: '#c14d30' },
].map(Object.freeze))

export const reactionFor = type => REACTIONS.find(reaction => reaction.type === type) ?? null
export const isReactionType = type => Boolean(reactionFor(type))

export function validReactionState(value) {
  if (!(value?.my_reaction === null || isReactionType(value?.my_reaction))) return false
  const counts = value.reactions_count
  if (!Number.isSafeInteger(counts?.total) || counts.total < 0) return false
  if (value.my_reaction && (counts.total === 0 || counts[value.my_reaction] === 0)) return false
  if (REACTIONS.some(({ type }) => counts[type] !== undefined && (!Number.isSafeInteger(counts[type]) || counts[type] < 0))) return false
  return !REACTIONS.every(({ type }) => counts[type] !== undefined)
    || REACTIONS.reduce((sum, { type }) => sum + counts[type], 0) === counts.total
}

export function rankedReactions(summary) {
  return REACTIONS.map(reaction => ({ ...reaction, count: summary?.[reaction.type] }))
    .filter(reaction => Number.isSafeInteger(reaction.count) && reaction.count > 0)
    .sort((a, b) => b.count - a.count)
}

export function reactionMenuPosition(anchor, menu, viewport) {
  const edge = 12, gap = 8
  const maxLeft = Math.max(edge, viewport.width - menu.width - edge)
  const above = anchor.top - menu.height - gap
  const desiredTop = above >= edge ? above : anchor.bottom + gap
  return {
    left: Math.max(edge, Math.min(anchor.left, maxLeft)),
    top: Math.max(edge, Math.min(desiredTop, viewport.height - menu.height - edge)),
  }
}
