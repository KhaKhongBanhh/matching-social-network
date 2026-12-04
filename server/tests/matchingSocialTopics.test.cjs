'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { socialTopics, taxonomyVersion } = require('../modules/ai_data/services/matchingSocialTopics');

test('social hashtags use exact allowlisted aliases, stable taxonomy order and unique topics', () => {
  assert.equal(taxonomyVersion, 1);
  assert.deepEqual(socialTopics(['MUSIC', 'âmnhạc', 'nhiếpảnh', 'Photography', 'du_lich']),
    ['travel', 'photography', 'music']);
  assert.deepEqual(socialTopics(['côngnghệ'.normalize('NFD'), 'đọcsách', 'ngoàitrời', 'bóngđá', 'nấuăn']),
    ['football', 'cooking', 'reading', 'technology', 'nature']);
  assert.deepEqual(socialTopics(['notmusic', 'photography_for_me', 'dating', 'sensitive', 'none']), []);
});
