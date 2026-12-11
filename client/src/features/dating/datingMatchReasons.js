const validCursor = value => typeof value === 'string' && /^[A-Za-z0-9._-]{1,1024}$/.test(value)

export function parseSuggestionBatch(meta) {
  return {
    batch: validCursor(meta?.batch) ? meta.batch : validCursor(meta?.presentation_batch) ? meta.presentation_batch : null,
    nextBatch: validCursor(meta?.next_batch) ? meta.next_batch : null,
  }
}

export function describeDatingMatchReasons(profile, catalog) {
  const reasons = profile?.match_reasons
  if (!Array.isArray(reasons)) return []

  const interestTags = new Set(profile.interest_tags)
  const shown = new Map()
  for (const reason of reasons) {
    if (reason?.surface !== 'DISCOVER' || shown.has(reason.code)) continue
    const fields = Object.keys(reason).length
    if (reason.schema_version === 3 && reason.code === 'LEARNED_INTEREST_MATCH' && fields === 4
      && interestTags.has(reason.interest_tag_id)) {
      const name = catalog?.tagsById.get(reason.interest_tag_id)?.toLocaleLowerCase('vi')
      if (name) shown.set(reason.code, `Bạn đang quan tâm đến ${name}. Người này cũng chọn ${name} trong hồ sơ Hẹn hò.`)
    }
    if (reason.schema_version !== 2) continue
    if (reason.code === 'COMPATIBLE_GOALS' && fields === 3 && catalog?.goalsById.has(profile.dating_goal)) {
      shown.set(reason.code, 'Hai bạn có mục tiêu hẹn hò tương thích.')
    }
    if (reason.code !== 'SHARED_INTERESTS' || !Number.isInteger(reason.count) ||
        reason.count < 1 || reason.count > Math.min(5, interestTags.size)) continue
    if (reason.count === 1 && fields === 5 && interestTags.has(reason.interest_tag_id)) {
      const name = catalog?.tagsById.get(reason.interest_tag_id)
      if (name) shown.set(reason.code, 'Hai bạn đều thích ' + name.toLocaleLowerCase('vi') + '.')
    } else if (reason.count > 1 && fields === 4) {
      shown.set(reason.code, `Hai bạn có ${reason.count} sở thích chung.`)
    }
  }
  return Array.from(shown, ([code, text]) => ({ code, text }))
}
