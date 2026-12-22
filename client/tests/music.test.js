import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clipPosition, musicSelection, validateMusic } from '../src/features/music/music.js'
import { coordinateMedia } from '../src/features/music/mediaCoordinator.js'
import { buildPostForm } from '../src/features/feed/postValidation.js'
import { buildPostEditForm } from '../src/features/feed/postEditValidation.js'
import { createPostDraft } from '../src/features/feed/draftStore.js'
import { createPostEditDrafts } from '../src/features/feed/postEditDrafts.js'
import { createStoryService } from '../src/features/stories/storyService.js'

const music = { track_id: '123', title: 'Nhạc thử', duration: 90, start: 40, clip_duration: 15 }

test('Clip positions wrap at segment end and invalid edits cannot reach publication', () => {
  assert.equal(clipPosition(music, 0), 40)
  assert.equal(clipPosition(music, 17), 42)
  assert.equal(validateMusic(music), null)
  assert.ok(validateMusic({ ...music, start: 80 }))
  assert.ok(validateMusic({ ...music, clip_duration: 31 }))
  const draft = { content: 'Bài thử', files: [], visibility: 'PUBLIC', music }
  assert.deepEqual(JSON.parse(buildPostForm(draft).get('music')), musicSelection(music))
  const edit = { ...draft, music: null, existingMedia: [], removedIds: [] }
  assert.equal(buildPostEditForm(edit).get('music'), 'null')
})

test('Audio coordinator permits a synchronized story, stops competing media and protects calls', () => {
  const media = (group, call = false) => ({ dataset: { musicGroup: group }, srcObject: call ? {} : null,
    paused: false, pause() { this.paused = true } })
  const audio = media('story-a'), video = media('story-a'), other = media('post-b')
  coordinateMedia(audio, [audio, video, other])
  assert.equal(video.paused, false); assert.equal(other.paused, true)
  const call = media(null, true)
  coordinateMedia(call, [call, audio, video])
  assert.equal(call.paused, false); assert.equal(audio.paused, true); assert.equal(video.paused, true)
  const next = media('post-c'); coordinateMedia(next, [call, next]); assert.equal(next.paused, true)
})

test('Draft resets remove music and edit drafts preserve the stored selection', () => {
  const draft = createPostDraft(); draft.set({ music }); draft.reset(); assert.equal(draft.getSnapshot().music, null)
  const drafts = createPostEditDrafts()
  const edit = drafts.forPost('user-a', { post_id: 'post-a', content: 'Bài', visibility: 'PUBLIC', music })
  assert.deepEqual(edit.getSnapshot().music, music)
  drafts.observeSession({ status: 'guest' }); assert.equal(edit.getSnapshot().music, null)
})

test('Story submission preserves its existing signature and serializes only the chosen clip', async () => {
  let body
  const service = createStoryService(async (path, options) => { body = options.body; return { data: { story_id: 'story-a' } } })
  await service.create(new Blob(['image']), 'Lời nhắn', undefined, music)
  assert.deepEqual(JSON.parse(body.get('music')), musicSelection(music))
  await service.create(new Blob(['image']), '', undefined)
  assert.equal(body.has('music'), false)
})
