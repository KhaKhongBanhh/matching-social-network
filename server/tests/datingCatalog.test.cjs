const { test } = require('node:test');
const assert = require('node:assert/strict');
const { datingCatalog, datingCatalogPatch, formatDatingCatalogFields } = require('../modules/dating/helpers/datingCatalog');
const { goal_compatibility: compatibility } = require('../modules/dating/catalog/dating-v1.json');

test('Vietnamese taxonomy v1 exposes stable IDs, 42 tags in six groups and five goals', () => {
  const ids = items => items.map(item => item.id);
  const tags = datingCatalog.interest_groups.flatMap(group => group.tags);
  assert.equal(datingCatalog.taxonomy_version, 1);
  assert.equal(datingCatalog.max_interest_tags, 5);
  assert.deepEqual(ids(datingCatalog.goals), ['long_term', 'marriage', 'casual_dating', 'get_to_know', 'friendship']);
  assert.equal(datingCatalog.interest_groups.length, 6);
  assert.equal(tags.length, 42);
  for (const list of [datingCatalog.goals, datingCatalog.interest_groups, tags]) {
    assert.equal(new Set(ids(list)).size, list.length);
    assert.ok(list.every(({ id, label }) => /^[a-z]+(?:_[a-z]+)*$/.test(id) && typeof label === 'string' && label.trim()));
  }
  assert.equal(tags.find(tag => tag.id === 'vietnamese_food').label, 'Món Việt');
  assert.equal('goal_compatibility' in datingCatalog, false);
});

test('goal compatibility is a complete symmetric catalog with a separate unknown case', () => {
  const goals = datingCatalog.goals.map(goal => goal.id);
  assert.equal(compatibility.version, 1);
  assert.equal(compatibility.missing_goal, 'unknown');
  assert.deepEqual(Object.keys(compatibility.pairs).sort(), [...goals].sort());
  for (const left of goals) {
    assert.deepEqual(Object.keys(compatibility.pairs[left]).sort(), [...goals].sort());
    for (const right of goals) {
      const value = compatibility.pairs[left][right];
      assert.ok(['aligned', 'open', 'different'].includes(value), left + '/' + right);
      assert.equal(value, compatibility.pairs[right][left]);
    }
  }
  assert.equal(compatibility.pairs.long_term.marriage, 'aligned');
  assert.equal(compatibility.pairs.long_term.casual_dating, 'different');
  assert.equal(compatibility.pairs.friendship.get_to_know, 'open');
});

test('catalog patch preserves omission and distinguishes clearing a goal from clearing tags', () => {
  assert.deepEqual(datingCatalogPatch({ bio: 'Giới thiệu cũ' }), {});
  assert.deepEqual(datingCatalogPatch({ dating_goal: '' }), { dating_goal: null });
  assert.deepEqual(datingCatalogPatch({ dating_goal: null }), { dating_goal: null });
  assert.deepEqual(datingCatalogPatch({ interest_tags: '[]' }), { interest_tags: [], interest_taxonomy_version: 1 });
  assert.deepEqual(datingCatalogPatch({ interest_tags: [] }), { interest_tags: [], interest_taxonomy_version: 1 });
  const five = ['music', 'coffee', 'walking', 'picnics', 'pets'];
  assert.deepEqual(datingCatalogPatch({ dating_goal: 'marriage', interest_tags: JSON.stringify(five) }), {
    dating_goal: 'marriage', interest_tags: five, interest_taxonomy_version: 1,
  });
});

test('catalog validation rejects label, arbitrary IDs, duplicate tags, malformed JSON and six tags', () => {
  for (const payload of [
    { dating_goal: 'Mối quan hệ lâu dài' }, { dating_goal: ['long_term'] }, { dating_goal: false },
    { interest_tags: null }, { interest_tags: 'music' }, { interest_tags: '"music"' },
    { interest_tags: {} }, { interest_tags: ['music', 'music'] }, { interest_tags: [false] }, { interest_tags: Array(1) },
    { interest_tags: ['invalid_tag'] }, { interest_tags: ['Âm nhạc'] },
    { interest_tags: ['music', 'coffee', 'walking', 'picnics', 'pets', 'movies'] },
  ]) assert.throws(() => datingCatalogPatch(payload), { statusCode: 400 });
});

test('serialized declaration defaults to empty and keeps the stored taxonomy revision', () => {
  assert.deepEqual(formatDatingCatalogFields({}), { dating_goal: null, interest_tags: [], taxonomy_version: 1 });
  assert.deepEqual(formatDatingCatalogFields({
    dating_goal: 'long_term', interest_tags: ['music'], interest_taxonomy_version: 2, region_code: '01',
  }), { dating_goal: 'long_term', interest_tags: ['music'], taxonomy_version: 2 });
});
