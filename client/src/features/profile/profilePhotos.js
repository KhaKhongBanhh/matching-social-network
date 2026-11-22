import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { postPath } from '../../services/postPath.js'

export function collectProfilePhotos(posts, apiBase) {
  const photos = new Map()
  for (const post of posts) {
    const source = postPath(post.post_id)
    if (!source || !Array.isArray(post.media)) continue
    for (const [index, media] of post.media.entries()) {
      if (media?.type !== 'IMAGE') continue
      const key = typeof media.media_id === 'string' ? `${source}:id:${media.media_id}` : `${source}:index:${index}`
      if (!photos.has(key)) photos.set(key, { key, source, src: resolveMediaUrl(media.url, apiBase), postId: post.post_id, mediaId: media.media_id, mediaIndex: index })
    }
  }
  return [...photos.values()]
}
