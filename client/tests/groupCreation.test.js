import test from 'node:test'
import assert from 'node:assert/strict'
import { createGroupDraft, createGroupController, createGroupService } from '../src/features/messages/groupCreation.js'
const key = 'b56721f7-c239-436f-a901-7899d7f476e1'
function setup(service) {
  const draft = createGroupDraft()
  draft.set({ name: ' Nhóm bạn ', selected: [{ user_id: 'b' }, { user_id: 'c' }] })
  return { draft, controller: createGroupController(service, draft, () => key) }
}
test('double submit writes once and only confirmed success clears draft', async () => {
  let resolve, calls = 0
  const { draft, controller } = setup(() => { calls++; return new Promise(done => { resolve = done }) })
  const flight = controller.submit(); await controller.submit(); assert.equal(calls, 1)
  assert.equal(draft.getSnapshot().name, ' Nhóm bạn ')
  resolve('/messages/g'); assert.equal(await flight, '/messages/g'); assert.deepEqual(draft.getSnapshot().selected, [])
})
test('lost response keeps identical key and payload for manual retry', async () => {
  const calls = []
  const { draft, controller } = setup(async payload => { calls.push(payload); if (calls.length === 1) throw new Error('lost'); return '/messages/g' })
  await controller.submit(); assert.equal(draft.getSnapshot().pending.client_creation_id, key)
  assert.equal(await controller.submit(), '/messages/g'); assert.equal(calls[0], calls[1])
})
test('late completion after navigation or logout cannot navigate or restore draft', async () => {
  let resolve
  const { draft, controller } = setup(() => new Promise(done => { resolve = done }))
  const flight = controller.submit(); controller.dispose(); draft.clear(); resolve('/messages/g')
  assert.equal(await flight, null); assert.equal(draft.getSnapshot().pending, null)
})
test('known rejection retains editable selection and invalid size never writes', async () => {
  const { draft, controller } = setup(async () => { throw Object.assign(new Error('inactive'), { status: 404 }) })
  await controller.submit(); assert.equal(draft.getSnapshot().pending, null); assert.equal(draft.getSnapshot().selected.length, 2)
  draft.set({ selected: [] }); await controller.submit(); assert.ok(draft.getSnapshot().error)
})
test('service requires exact group identity, members and roles', async () => {
  const payload = { name: 'Nhóm', participant_ids: ['b', 'c'], client_creation_id: key }
  const dto = { conversation_id: 'g', type: 'GROUP', name: 'Nhóm', members: [{ user_id: 'a', role: 'ADMIN' }, { user_id: 'b', role: 'MEMBER' }, { user_id: 'c', role: 'MEMBER' }] }
  let data = dto
  const service = createGroupService(async (path, options) => {
    assert.equal(path, '/v1/conversations'); assert.equal(options.body.client_creation_id, key); return { data }
  }, 'a')
  assert.equal(await service(payload), '/messages/g')
  data = { ...dto, members: dto.members.slice(0, 2) }; await assert.rejects(service(payload))
  data = { ...dto, type: 'DIRECT' }; await assert.rejects(service(payload))
})
