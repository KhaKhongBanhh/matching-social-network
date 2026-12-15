const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Op } = require('sequelize');
const { discoveryFilters, eligibleUser } = require('../modules/dating/helpers/discoveryEligibility');

test('legacy profiles without preferences use the adult floor and have no upper age limit', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 1, 28, 12) });
  for (const preference of [null, {}, { min_age: 15, max_age: null, preferred_gender: 'ANY' }]) {
    const { userWhere, profileWhere } = discoveryFilters({ region_code: null, preference });
    assert.deepEqual(userWhere, { date_of_birth: { [Op.lte]: '2008-02-28' } });
    assert.deepEqual(profileWhere, {});
  }
});

test('exact age includes both birthdays at the boundary and rejects a leap-day birthday still to come', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 1, 28, 12) });
  const profile = { preference: { min_age: 18, max_age: 18, preferred_gender: 'OTHER' } };
  const onFebruary28 = discoveryFilters(profile).userWhere;
  assert.equal(onFebruary28.gender, 'OTHER');
  assert.deepEqual(onFebruary28.date_of_birth, { [Op.gte]: '2007-03-01', [Op.lte]: '2008-02-28' });
  t.mock.timers.setTime(new Date(2026, 2, 1, 12).getTime());
  assert.deepEqual(discoveryFilters(profile).userWhere.date_of_birth, {
    [Op.gte]: '2007-03-02', [Op.lte]: '2008-03-01',
  });
});

test('enabled radius uses unrounded regional distance and the legacy 100 km fallback', () => {
  const profile = { region_code: '01', preference: { distance_filter_enabled: true } };
  const { profileWhere, distances } = discoveryFilters(profile);
  const allowed = profileWhere.region_code[Op.in];
  assert.equal(distances.get('01'), 0);
  assert.ok(allowed.includes('01'));
  assert.ok(allowed.includes('24')); // Bắc Ninh is about 56 km from the Hà Nội reference point.
  assert.ok(!allowed.includes('33')); // Hưng Yên is just over 100 km. Its displayed value rounds down.
  const narrower = discoveryFilters({ ...profile, preference: { ...profile.preference, max_distance_km: 1 } });
  assert.deepEqual(narrower.profileWhere.region_code[Op.in], ['01']);
});

test('an enabled radius with unknown origin yields no candidates, disabling it permits missing regions', () => {
  for (const region_code of [null, 'XX']) {
    const profile = { region_code, preference: { distance_filter_enabled: true } };
    assert.deepEqual(discoveryFilters(profile).profileWhere.region_code[Op.in], []);
    const disabled = discoveryFilters({ ...profile, preference: { distance_filter_enabled: false, max_distance_km: 1 } });
    assert.deepEqual(disabled.profileWhere, {});
  }
});

test('candidate user join requires the requested user association and an active account', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 1, 28, 12) });
  const join = eligibleUser('user', ['user_id']);
  assert.equal(join.as, 'user');
  assert.equal(join.required, true);
  assert.deepEqual(join.attributes, ['user_id']);
  assert.deepEqual(join.where.date_of_birth, { [Op.lte]: '2008-02-28' });
  const account = join.include.find(association => association.as === 'account');
  assert.equal(account.required, true);
  assert.deepEqual(account.where, { is_active: true, role: 'USER' });
});
