const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { serverRequire } = require('./authDemo.cjs');
const cases = require('../../fixtures/matching/golden/cases.json');

const birthDate = age => (new Date().getFullYear() - age) + '-01-01';
const setFilters = (actor, body) => actor.request('dating/preferences', { method: 'PUT', body });
const discover = actor => actor.request('dating/suggestions', { query: { limit: 30 } });
const likes = actor => actor.request('dating/likes', { query: { limit: 50 } });
const cardFor = (response, actor) => response.data.find(card => card.user.user_id === actor.userId);

function pair(left, right) {
  const [user_id_1, user_id_2] = [left.userId, right.userId].sort();
  return { user_id_1, user_id_2 };
}

function checkPrivacy(value, id) {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!cases.discoverForbiddenKeys.includes(key), id + ' exposed ' + key);
    checkPrivacy(child, id);
  }
}

async function expectRefusal(request, statuses, id) {
  let failure;
  try { await request; } catch (error) { failure = error; }
  assert.ok(failure && statuses.includes(failure.status), id + ' expected HTTP ' + statuses + ', got ' + (failure?.status ?? 'success'));
  return failure;
}

// The caller owns the API/DB selection and cleanup of its registered accounts.
async function runMatchingGolden({ register, putProfile, swipe, models }) {
  const ownedIds = [];
  async function actor(label, defaults, given = {}) {
    const data = { ...defaults, ...given };
    const account = await register('Golden ' + label, { birthDate: birthDate(data.age), gender: data.gender });
    ownedIds.push(account.userId);
    const fields = data.region ? { region_code: data.region } : {};
    const profile = (await putProfile(account, fields)).data;
    await setFilters(account, { ...defaults.preferences, ...given.preferences });
    return { ...account, profileId: profile.dating_profile_id };
  }
  const viewer = label => actor(label, cases.viewer);
  const candidate = (label, given) => actor(label, cases.candidateDefaults, given);
  const changeAge = (account, age) => models.User.update({ date_of_birth: birthDate(age) }, { where: { user_id: account.userId } });
  const deactivate = account => models.Account.update({ is_active: false }, { where: { account_id: account.accountId } });
  const block = (from, to) => from.request('friends/block', { method: 'POST', body: { blocked_id: to.userId } });
  const outgoing = (from, to) => models.SwipeInteraction.count({ where: { swiper_id: from.userId, swiped_id: to.userId } });
  const matches = (from, to) => models.DatingMatch.count({ where: pair(from, to) });

  async function checkDiscover() {
    const me = await viewer('discover');
    const friend = await register('Golden shared connection');
    const people = new Map();
    await models.Friendship.create(pair(me, friend));
    for (const { id, given } of cases.discoverCases) {
      const peer = await candidate(id, given);
      people.set(id, peer);
      if (given.sharedFriend) await models.Friendship.create(pair(peer, friend));
      if (given.missingPreference) await models.DatingPreference.destroy({ where: { dating_profile_id: peer.profileId } });
      if (given.reverse) await swipe(peer, me, given.reverse);
      if (given.outgoing) await swipe(me, peer, given.outgoing);
      if (given.previousMatch) await models.DatingMatch.create({ ...pair(me, peer), is_active: given.previousMatch === 'active' });
      if (given.block === 'viewer') await block(me, peer);
      if (given.block === 'candidate') await block(peer, me);
      if (given.paused) await putProfile(peer, { is_active: false });
      if (given.ageAfterOptIn) await changeAge(peer, given.ageAfterOptIn);
      if (given.inactiveAccount) await deactivate(peer);
    }
    const results = await discover(me);
    const incoming = await likes(me);
    assert.ok(!cardFor(results, me), 'self must be excluded');
    for (const { id, expect } of cases.discoverCases) {
      const peer = people.get(id);
      const card = cardFor(results, peer);
      assert.equal(Boolean(card), expect.discover, id + ' Discover');
      assert.equal(cardFor(incoming, peer)?.like_direction ?? null, expect.likes, id + ' incoming');
      checkPrivacy(card, id);
    }
    const ranking = results.data.map(row => row.user.user_id);
    for (const [first, second] of cases.rankBefore) {
      // This pair has no declared ranking evidence. Only baseline uses shared friends to break the tie.
      if (results.meta.batch && first === 'compatible-shared-friend' && second === 'compatible') continue;
      const firstIndex = ranking.indexOf(people.get(first).userId);
      assert.ok(firstIndex >= 0 && firstIndex < ranking.indexOf(people.get(second).userId), first + ' before ' + second);
    }
    // Verify the public facts backing the expected reasons. M0 has no reason emitter.
    for (const { id, candidate, surface, expect, mutualFriends } of cases.reasonCases) {
      const peer = people.get(candidate);
      const codes = [];
      const card = cardFor(surface === 'DISCOVER' ? results : incoming, peer);
      if (card && surface === 'DISCOVER') {
        codes.push('VIEWER_FILTERS_MET');
        if (card.mutual_friends_count > 0) codes.push('SHARED_CONNECTIONS');
        if (mutualFriends !== undefined) assert.equal(card.mutual_friends_count, mutualFriends, id);
      }
      if (surface === 'INCOMING_LIKES' && ['RIGHT', 'SUPER'].includes(card?.like_direction)) codes.push('RECEIVED_LIKE');
      assert.deepEqual(codes, expect, id);
    }
    // Keep this cohort out of subsequent draws, even when the service limits sampling.
    await models.DatingProfile.update({ is_active: false }, { where: { dating_profile_id: [...people.values()].map(person => person.profileId) } });
  }

  async function checkStale() {
    const me = await viewer('stale');
    const messages = new Set();
    for (const { id, change, directions, expect } of cases.staleCases) {
      await setFilters(me, cases.viewer.preferences);
      const peer = await candidate(id);
      const before = await discover(me);
      assert.ok(cardFor(before, peer), id + ' should start with a real card');
      const previousStatus = (await me.request('dating/swipe/' + peer.userId)).data;
      switch (change) {
        case 'reverse-left': await swipe(peer, me, 'LEFT'); break;
        case 'viewer-narrows-age': await setFilters(me, { max_age: 72 }); break;
        case 'viewer-changes-gender': await setFilters(me, { preferred_gender: 'MALE' }); break;
        case 'remove-region': await putProfile(peer, { region_code: '' }); break;
        case 'pause': await putProfile(peer, { is_active: false }); break;
        case 'block': await block(peer, me); break;
        case 'underage': await changeAge(peer, 17); break;
        default: assert.fail('Unknown stale scenario ' + change);
      }
      for (const direction of directions) {
        const failure = await expectRefusal(swipe(me, peer, direction), [expect.status], id);
        assert.equal(failure.errors, null, id + ' must not expose rejection details');
        messages.add(failure.message);
      }
      if (change === 'reverse-left') {
        assert.deepEqual((await me.request('dating/swipe/' + peer.userId)).data, previousStatus, id + ' status must describe only my own action');
      }
      const after = await discover(me);
      assert.ok(!cardFor(after, peer), id + ' remained in Discover');
      assert.equal(before.meta.super_like_quota.remaining - after.meta.super_like_quota.remaining, expect.superSpent, id);
      assert.equal(await outgoing(me, peer), expect.outgoingRows, id);
      assert.equal(await matches(me, peer), expect.matches, id);
    }
    assert.equal(messages.size, 1, 'stale swipes must not disclose why the peer became unavailable');
  }

  async function checkLegacyViewer() {
    const { id, expect } = cases.legacyViewer;
    const me = await viewer(id);
    const peer = await candidate(id + '-peer', { gender: 'OTHER', region: null });
    await models.DatingPreference.destroy({ where: { dating_profile_id: me.profileId } });
    assert.equal(Boolean(cardFor(await discover(me), peer)), expect.discover, id);
    const response = await swipe(me, peer, 'RIGHT');
    assert.equal(response.data.direction, expect.direction, id);
    assert.equal(response.data.is_match, expect.match, id);
  }

  async function checkExhausted() {
    const { id, expect } = cases.exhaustedQuota;
    const me = await viewer(id);
    const rejected = await candidate(id + '-peer');
    const other = await candidate(id + '-other');
    assert.ok(cardFor(await discover(me), rejected), id + ' begins eligible');
    await swipe(rejected, me, 'LEFT');
    await swipe(me, other, 'SUPER');
    const result = await expectRefusal(swipe(me, rejected, 'SUPER'), [expect.unavailableStatus], id);
    assert.equal(result.errors, null, id);
    assert.equal((await discover(me)).meta.super_like_quota.remaining, expect.remaining, id);
    assert.equal(await outgoing(me, rejected), expect.outgoingRows, id);
    assert.equal(await matches(me, rejected), expect.matches, id);
  }

  async function checkIncoming() {
    const me = await viewer('inbox');
    for (const { id, reverse, direction, outsideGender, expect } of cases.incomingDecisions) {
      const peer = await candidate(id, outsideGender ? { gender: 'OTHER' } : {});
      await swipe(peer, me, reverse);
      assert.ok(!cardFor(await discover(me), peer), id + ' outside Discover');
      assert.equal(cardFor(await likes(me), peer)?.like_direction, reverse, id);
      const response = (await swipe(me, peer, direction)).data;
      assert.equal(response.direction, direction, id);
      assert.equal(response.is_match, expect.match, id);
      const retry = (await swipe(me, peer, direction)).data;
      assert.deepEqual(retry, response, id + ' retry');
      assert.equal(await outgoing(me, peer), expect.outgoingRows, id);
      assert.equal(await matches(me, peer), Number(expect.match), id);
    }
  }

  async function checkViewer() {
    const peer = await candidate('viewer-check-target');
    for (const { id, change, expect } of cases.viewerCases) {
      const me = await viewer(id);
      assert.ok(cardFor(await discover(me), peer), id + ' begins eligible');
      switch (change) {
        case 'pause': await putProfile(me, { is_active: false }); break;
        case 'underage': await changeAge(me, 17); break;
        case 'deactivate': await deactivate(me); break;
        default: assert.fail('Unknown viewer change ' + change);
      }
      await expectRefusal(discover(me), [expect.browseStatus], id);
      await expectRefusal(likes(me), [expect.browseStatus], id);
      await expectRefusal(swipe(me, peer, 'SUPER'), expect.swipeStatuses, id);
      assert.equal(await outgoing(me, peer), expect.outgoingRows, id);
    }
  }

  async function checkRace() {
    const { expect, orders } = cases.race;
    for (const order of orders) {
      const me = await viewer(order);
      const peer = await candidate(order + '-peer');
      const before = await discover(me);
      assert.ok(cardFor(before, peer), order);
      const sendSuper = async () => {
        try {
          const result = await swipe(me, peer, 'SUPER');
          assert.equal(result.data.direction, 'SUPER', order);
          assert.equal(result.data.is_match, false, order);
          return 200;
        } catch (error) {
          if (error.status !== 404) throw error;
          return 404;
        }
      };
      const pass = async () => {
        const result = await swipe(peer, me, 'LEFT');
        assert.equal(result.data.direction, 'LEFT', order);
        assert.equal(result.data.is_match, false, order);
      };
      let superHttp;
      if (order === 'pass-first') { await pass(); superHttp = await sendSuper(); }
      else if (order === 'super-first') { superHttp = await sendSuper(); await pass(); }
      else { [superHttp] = await Promise.all([sendSuper(), pass()]); }
      if (expect[order]) assert.equal(superHttp, expect[order].superHttp, order);
      assert.equal(await sendSuper(), superHttp, order + ' retry');
      await pass();
      const totalSuper = await outgoing(me, peer);
      assert.equal(totalSuper, expect[order]?.outgoingSuper ?? Number(superHttp === 200), order);
      assert.equal(await outgoing(peer, me), expect.all.passRows, order);
      assert.equal(await matches(me, peer), expect.all.matches, order);
      const notificationCount = await models.Notification.count({ where: {
        type: 'DATING_MATCH', recipient_id: [me.userId, peer.userId], sender_id: [me.userId, peer.userId],
      } });
      assert.equal(notificationCount, expect.all.matchingNotifications, order);
      const after = await discover(me);
      assert.equal(before.meta.super_like_quota.remaining - after.meta.super_like_quota.remaining, totalSuper, order);
      assert.ok(!cardFor(after, peer), order);
    }
  }

  async function checkRollback() {
    const { id, expect } = cases.rollback;
    const me = await viewer(id);
    const peer = await candidate(id + '-peer');
    const initialQuota = (await discover(me)).meta.super_like_quota.remaining;
    await swipe(peer, me, 'RIGHT');

    // Inject a failure in the same process as the service, after its swipe and
    // match writes. The API process remains available to verify and retry.
    const service = serverRequire('./modules/dating/services/swipe.service');
    const failure = new Error('Golden message write failure');
    const createMessage = mock.method(models.Message, 'create', async () => { throw failure; });
    try {
      await assert.rejects(service.swipe(me.userId, peer.userId, 'SUPER'), error => error === failure);
    } finally {
      createMessage.mock.restore();
    }

    assert.equal(await outgoing(me, peer), expect.outgoingRows, id);
    assert.equal(await matches(me, peer), expect.matches, id);
    assert.equal(await models.Conversation.count({ where: { created_by: [me.userId, peer.userId] } }), 0, id);
    assert.equal(initialQuota - (await discover(me)).meta.super_like_quota.remaining, expect.superSpent, id);
    const { data, meta } = await swipe(me, peer, 'SUPER');
    assert.equal(data.is_match, true, id + ' retry');
    assert.equal(meta.super_like_quota.remaining, initialQuota - 1, id + ' retry');
    assert.equal(await outgoing(me, peer), 1, id + ' retry');
    assert.equal(await matches(me, peer), 1, id + ' retry');
  }

  try {
    await checkDiscover();
    await checkLegacyViewer();
    await checkStale();
    await checkIncoming();
    await checkViewer();
    await checkRace();
    await checkExhausted();
    await checkRollback();
  } finally {
    // Blocks have no cross-schema cascade from account deletion.
    if (ownedIds.length) await models.UserBlock.destroy({ where: { blocker_id: ownedIds, blocked_id: ownedIds } });
  }
  console.log('PASS: matching Golden v' + cases.version + ' Discover, incoming, partial order, reason evidence, privacy, stale cards, viewer eligibility, retries, rollback and swipe races.');
}

module.exports = { runMatchingGolden };
