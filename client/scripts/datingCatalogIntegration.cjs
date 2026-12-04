const assert = require('node:assert/strict');

const fields = ({ dating_goal, interest_tags, taxonomy_version }) => ({ dating_goal, interest_tags, taxonomy_version });
const json = (actor, body) => actor.request('dating/profile', { method: 'PUT', body });
const emptyDeclaration = { dating_goal: null, interest_tags: [], taxonomy_version: 1 };

async function runDatingCatalogIntegration({ register, putProfile, swipe, models }) {
  const birthDate = (new Date().getFullYear() - 58) + '-01-01';
  const viewer = await register('QA M3 Viewer', { birthDate });
  const peer = await register('QA M3 Declared Profile', { birthDate });

  const { data: catalog } = await viewer.request('dating/catalog');
  assert.equal(catalog.taxonomy_version, 1);
  assert.equal(catalog.max_interest_tags, 5);
  assert.equal(catalog.goals.length, 5);
  assert.equal(catalog.interest_groups.flatMap(group => group.tags).length, 42);
  assert.equal(catalog.goals.find(goal => goal.id === 'long_term').label, 'Mối quan hệ lâu dài');
  assert.equal('goal_compatibility' in catalog, false);

  const { data: legacy } = await putProfile(viewer, { bio: 'QA hồ sơ cũ', is_active: true });
  assert.deepEqual(fields(legacy), emptyDeclaration);
  const { data: created } = await putProfile(peer, {
    bio: 'QA hồ sơ mở rộng', region_code: '01', is_active: true,
    dating_goal: 'long_term', interest_tags: '["music","coffee","picnics"]',
  });
  const initial = { dating_goal: 'long_term', interest_tags: ['music', 'coffee', 'picnics'], taxonomy_version: 1 };
  assert.deepEqual(fields(created), initial);
  const stored = await models.DatingProfile.findByPk(created.dating_profile_id);
  assert.deepEqual(stored.interest_tags, initial.interest_tags);
  assert.equal(stored.interest_taxonomy_version, 1);

  const { data: legacyUpdate } = await putProfile(peer, { bio: 'QA cập nhật từ client cũ' });
  assert.deepEqual(fields(legacyUpdate), initial);
  assert.equal(legacyUpdate.bio, 'QA cập nhật từ client cũ');
  assert.equal(legacyUpdate.region_code, '01');
  assert.equal(legacyUpdate.is_active, true);
  assert.deepEqual(legacyUpdate.preferences, created.preferences);

  const publicProfile = async () => (await viewer.request('dating/profiles/' + peer.userId)).data;
  const preview = await publicProfile();
  assert.deepEqual(fields(preview), initial);
  assert.equal('preferences' in preview, false);
  assert.equal('region_code' in preview, false);

  for (const actor of [viewer, peer]) {
    await actor.request('dating/preferences', { method: 'PUT', body: { min_age: 56, max_age: 60 } });
  }
  const { data: discover } = await viewer.request('dating/suggestions', { query: { limit: 30 } });
  const card = discover.find(item => item.user.user_id === peer.userId);
  assert.ok(card, 'declared fields do not exclude an otherwise eligible profile');
  assert.deepEqual(fields(card), initial);
  assert.equal('goal_compatibility' in card, false);
  assert.equal('reciprocal_fit' in card, false);
  await swipe(peer, viewer, 'RIGHT');
  const { data: likes } = await viewer.request('dating/likes');
  const incoming = likes.find(item => item.user.user_id === peer.userId);
  assert.ok(incoming, 'incoming RIGHT remains visible with declared profile fields');
  assert.deepEqual(fields(incoming), initial);
  assert.equal(incoming.like_direction, 'RIGHT');

  const fiveTags = ['music', 'coffee', 'picnics', 'walking', 'pets'];
  const { data: upgraded } = await json(peer, { interest_tags: fiveTags });
  assert.deepEqual(fields(upgraded), { ...initial, interest_tags: fiveTags });
  const { data: clearedGoal } = await json(peer, { dating_goal: null });
  assert.deepEqual(fields(clearedGoal), { ...emptyDeclaration, interest_tags: fiveTags });

  for (const patch of [
    { dating_goal: 'Mối quan hệ lâu dài' },
    { interest_tags: ['unknown_tag'] },
    { interest_tags: ['music', 'music'] },
    { interest_tags: [...fiveTags, 'movies'] },
    { interest_tags: null },
  ]) await assert.rejects(json(peer, { bio: 'Không được ghi một phần', ...patch }), { status: 400 });
  await assert.rejects(putProfile(peer, { interest_tags: '[music]' }), { status: 400 });
  const { data: afterReject } = await peer.request('dating/profile');
  assert.deepEqual(fields(afterReject), fields(clearedGoal));
  assert.equal(afterReject.bio, legacyUpdate.bio);

  await json(peer, { dating_goal: 'marriage' });
  const { data: cleared } = await putProfile(peer, { dating_goal: '', interest_tags: '[]' });
  assert.deepEqual(fields(cleared), emptyDeclaration);
  assert.deepEqual(fields(await publicProfile()), emptyDeclaration);
  assert.equal(cleared.bio, legacyUpdate.bio);
  assert.equal(cleared.region_code, legacyUpdate.region_code);
  console.log('PASS: Dating catalog v1, optional legacy profiles, private/public contract, Discover and Likes payloads, validation and partial updates.');
}

module.exports = { runDatingCatalogIntegration };
