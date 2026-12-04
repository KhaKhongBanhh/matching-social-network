'use strict';

const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { sealPresentation, openPresentation, stableId } = require('../modules/dating/helpers/presentationToken');
const { rankCandidates } = require('../modules/dating/helpers/matchingRanker');
const { hybridEvidence, servedEvents, observeCard, swipeEvent } = require('../modules/dating/services/behavioralTracking.service');
const { readMatchingRetention } = require('../config/matchingRetention');

const originalSecret = process.env.JWT_ACCESS_SECRET;
before(() => { process.env.JWT_ACCESS_SECRET = 'isolated-presentation-unit-key'; });
after(() => {
  if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
  else process.env.JWT_ACCESS_SECRET = originalSecret;
});

const rankedAt = new Date('2026-01-01T00:00:00.000Z');
const context = {
  actor_id: 'viewer', subject_id: 'candidate', surface: 'DISCOVER', position: 1,
  slate_id: 'e98efb76-7fcc-4e16-8ba0-2479ab67c9ed', request_id: 'a695ba1a-5532-4d5a-b758-9398bad0f481',
  presentation_id: '68555b5b-7ecc-4ebd-ab69-377913ed27d9', session_id: '43173f6e-a9e1-438a-b898-d77fe41406b3',
  policy_version: 'matching-v2', feature_version: 'declared-v2', taxonomy_version: '1',
  sampling_probability: 1 / 9, authorization_at: rankedAt,
};

test('presentation is opaque, fixed-width, bound to account, subject and surface, and expires at the boundary', () => {
  const issued = rankedAt.getTime() + 100;
  const epochs = { dating_personalization: [2147483647, 9], evaluation_training: [99, 12] };
  const token = sealPresentation(context, epochs, issued);
  const withoutGrants = sealPresentation(context, {}, issued);
  assert.equal(token.length, withoutGrants.length);
  assert.notEqual(token, sealPresentation(context, epochs, issued));
  assert.deepEqual(openPresentation(token, 'viewer', 'candidate', 'DISCOVER', issued), { ...context, expected_epochs: epochs });
  assert.deepEqual(openPresentation(withoutGrants, 'viewer', 'candidate', 'DISCOVER', issued).expected_epochs, {});
  for (const [actor, subject, surface] of [
    ['other', 'candidate', 'DISCOVER'], ['viewer', 'other', 'DISCOVER'], ['viewer', 'candidate', 'INCOMING_LIKES_DETAIL'],
  ]) assert.equal(openPresentation(token, actor, subject, surface, issued), null);
  const change = token[10] === 'a' ? 'b' : 'a';
  assert.equal(openPresentation(token.slice(0, 10) + change + token.slice(11), 'viewer', 'candidate', 'DISCOVER', issued), null);
  assert.equal(openPresentation(token, 'viewer', 'candidate', 'DISCOVER', issued + readMatchingRetention().presentationTokenMs), null);
  assert.equal(openPresentation(token, 'viewer', 'candidate', 'DISCOVER', issued - 1), null);
  assert.equal(openPresentation(token, 'viewer', 'candidate', 'DISCOVER', issued + 1000, issued - 1), null);
  assert.equal(openPresentation(token, 'viewer', 'candidate', 'DISCOVER', issued + 1000, issued + 1001), null);
  assert.equal(stableId('batch', 'subject', 1), stableId('batch', 'subject', 1));
  assert.notEqual(stableId('batch', 'subject', 1), stableId('next-batch', 'subject', 1));
});

test('dating learning captures an immutable allowlisted copy only with paired dating grants', () => {
  const issued = rankedAt.getTime() + 100;
  const tags = ['photography', 'music', 'invalid', 'photography'];
  const consent = { dating_personalization: [2, 3], evaluation_training: [1, 1] };
  const granted = sealPresentation(context, consent, issued, tags);
  const evalOnly = sealPresentation(context, { evaluation_training: [1, 1] }, issued, tags);
  tags[0] = 'travel';
  assert.equal(granted.length, evalOnly.length);
  assert.deepEqual(openPresentation(granted, 'viewer', 'candidate', 'DISCOVER', issued).captured_interest_tags, ['photography', 'music']);
  assert.equal(openPresentation(evalOnly, 'viewer', 'candidate', 'DISCOVER', issued).captured_interest_tags, undefined);
});

test('refresh retains the observation identity when another card changes, and saves distinct immutable ranking evidence', () => {
  const items = ['a', 'b'].map(user_id => ({ user: { user_id } }));
  const evidence = items.map(() => ({
    payload: { selection_kind: 'legacy', sampling_policy_version: 'legacy-v1' },
    snapshot: { ranked_at: rankedAt.toISOString(), scorer_version: 'legacy-v1', reverse_preference: true, mutual_friends_count: 0 },
  }));
  const params = { surface: 'DISCOVER', batch: 'batch', rankedAt, policyVersion: 'matching-v1', evidence };
  const [first] = servedEvents('viewer', items, params);
  const [refresh] = servedEvents('viewer', items, params);
  assert.equal(first.business_key, refresh.business_key);
  assert.equal(first.presentation_id, refresh.presentation_id);
  evidence[1].snapshot.mutual_friends_count = 1;
  const [newRanking] = servedEvents('viewer', items, params);
  assert.notEqual(newRanking.slate_id, first.slate_id);
  assert.notEqual(newRanking.business_key, first.business_key);
  assert.equal(newRanking.presentation_id, first.presentation_id);
  const [, moved] = servedEvents('viewer', [...items].reverse(), { ...params, evidence: [...evidence].reverse() });
  assert.equal(moved.position, 2);
  assert.equal(moved.presentation_id, first.presentation_id);
  assert.notEqual(moved.slate_id, newRanking.slate_id);
});

test('legacy and wrong-surface swipes are unknown, valid token-only swipes retain their original consent snapshot', () => {
  const swipe = { swipe_id: 'new-decision', createdAt: new Date(), direction: 'RIGHT' };
  const token = sealPresentation({ ...context, authorization_at: new Date() }, {});
  const known = swipeEvent('viewer', 'candidate', swipe, { presentation_id: token });
  assert.equal(known.payload.attribution, 'direct_interaction');
  assert.deepEqual(known.expected_epochs, {});
  for (const attribution of [undefined, { presentation_id: token, surface: 'INCOMING_LIKES_DETAIL' }]) {
    const unknown = swipeEvent('viewer', 'candidate', swipe, attribution);
    assert.deepEqual(unknown.payload, { direction: 'RIGHT', attribution: 'unknown' });
    assert.equal(unknown.presentation_id, undefined);
    assert.equal(unknown.business_key, known.business_key);
  }
});

test('ranking evidence captures the actual selected tail and fixed nominated slot, independent of later profile edits', () => {
  const viewer = { dating_goal: 'marriage', interest_tags: ['music'] };
  const candidates = Array.from({ length: 12 }, (_, i) => ({
    dating_profile_id: String(i), dating_goal: 'long_term', interest_tags: ['music'], reciprocal_fit: i % 2 ? true : null,
  }));
  const { selected, ranked } = rankCandidates(viewer, candidates, { limit: 10, seed: 'm5' });
  const exploration = selected[9].selection;
  const evidence = hybridEvidence(selected[9], viewer, rankedAt, ranked.length, exploration, selected.length);
  assert.deepEqual(evidence.payload, {
    selection_kind: 'exploration', eligible_pool_size: 12, exploration_pool_size: 3,
    exploration_position: 10, selection_probability: 1 / 3, position_probability_given_selection: 1,
    sampling_policy_version: 'conditional-tail-v1',
  });
  const rankedEvidence = hybridEvidence(selected[0], viewer, rankedAt, ranked.length, exploration, selected.length);
  assert.equal(rankedEvidence.payload.selection_probability, 1);
  viewer.interest_tags.length = 0;
  selected[9].candidate.interest_tags.length = 0;
  assert.equal(evidence.snapshot.shared_interest_count, 1);
  assert.equal(evidence.snapshot.viewer_interests_missing, false);
  assert.equal(evidence.snapshot.subject_interests_missing, false);
  assert.equal(evidence.snapshot.ranked_at, rankedAt.toISOString());
  assert.equal('interest_tags' in evidence.snapshot, false);
});

test('observation allowlist rejects extra payload, unissued attributes, inactive event types and off-surface details', async () => {
  const input = { event_type: 'card_impression', surface: 'DISCOVER', subject_id: 'candidate', occurred_at: rankedAt.toISOString() };
  for (const changed of [
    { content: 'not accepted' }, { event_type: 'match_created' }, { event_type: 'detail_open' },
    { presentation_id: 'invalid' }, { occurred_at: 'unknown' }, { consent_scope: 'evaluation_training' },
  ]) await assert.rejects(observeCard('viewer', { ...input, ...changed }), { statusCode: 400 });
});
