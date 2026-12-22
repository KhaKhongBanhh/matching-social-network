const collection = '/v1/stories'
import { musicSelection } from '../music/music.js'
const entry = storyId => `${collection}/${encodeURIComponent(storyId)}`

export function createStoryService(request) {
  return {
    async feed(signal) {
      const { data } = await request(`${collection}/feed`, { auth: true, signal })
      if (!Array.isArray(data)) throw new Error('Không đọc được danh sách tin.')
      return data
    },
    async create(file, caption, signal, music) {
      const body = new FormData()
      body.set('media', file)
      if (caption.trim()) body.set('caption', caption.trim())
      if (music) body.set('music', JSON.stringify(musicSelection(music)))
      const { data } = await request(collection, { method: 'POST', body, auth: true, signal })
      if (!data?.story_id) throw new Error('Chưa xác nhận được kết quả đăng tin.')
      return data
    },
    media: (id, signal) => request(`${entry(id)}/media`, { auth: true, responseType: 'blob', signal }),
    preview: (id, signal) => request(`${entry(id)}/preview`, { auth: true, responseType: 'blob', signal }),
    viewed: (id, signal) => request(`${entry(id)}/view`, { method: 'POST', auth: true, signal }),
    async reply(id, payload, signal) {
      const { data } = await request(`${entry(id)}/replies`, { auth: true, method: 'POST', body: payload, signal })
      if (!data?.message_id || data.client_message_id !== payload.client_message_id) {
        throw new Error('Chưa xác nhận được phản hồi.')
      }
      return data
    },
    viewers: (id, page, signal) => request(`${entry(id)}/viewers`, { auth: true, query: { page, limit: 20 }, signal }),
    remove: (id, signal) => request(entry(id), { method: 'DELETE', auth: true, signal }),
  }
}

export function groupActiveStories(groups, now = Date.now()) {
  return groups.flatMap(group => {
    const stories = group.stories.filter(story => Date.parse(story.expires_at) > now)
    if (!stories.length) return []
    return [{ ...group, stories, has_unviewed: stories.some(story => !story.is_viewed) }]
  }).sort((a, b) => Number(b.is_mine) - Number(a.is_mine) ||
    Number(b.has_unviewed) - Number(a.has_unviewed) ||
    Date.parse(b.stories.at(-1).created_at) - Date.parse(a.stories.at(-1).created_at))
}
