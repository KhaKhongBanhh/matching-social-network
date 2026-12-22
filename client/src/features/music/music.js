export function musicSelection(music) {
  return music ? { track_id: music.track_id, start: music.start, duration: music.clip_duration } : null
}

export function validateMusic(music) {
  if (music == null) return null
  if (!/^[1-9]\d{0,19}$/.test(music.track_id) || !Number.isSafeInteger(music.start) || music.start < 0
    || !Number.isSafeInteger(music.clip_duration) || music.clip_duration < 5 || music.clip_duration > 30
    || !Number.isSafeInteger(music.duration) || music.start + music.clip_duration > music.duration) {
    return 'Đoạn nhạc chưa hợp lệ. Hãy chọn lại điểm bắt đầu và thời lượng.'
  }
  return null
}

export const musicTime = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export function clipPosition(music, elapsed) {
  return music.start + Math.max(0, elapsed % music.clip_duration)
}
