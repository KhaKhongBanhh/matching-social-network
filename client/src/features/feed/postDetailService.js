import { createPostService } from './postService.js'

export function createPostDetailService(api, id) {
  const service = createPostService(api)
  return { ...service, async getFeed({ signal } = {}) {
    return { posts: [await service.getPost(id, { signal })], hasNext: false, cursor: null }
  } }
}
