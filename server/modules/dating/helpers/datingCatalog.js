const ApiError = require('../../../utils/ApiError');
const { goal_compatibility, ...datingCatalog } = require('../catalog/dating-v1.json');

const goals = new Set(datingCatalog.goals.map(goal => goal.id));
const interests = new Set(datingCatalog.interest_groups.flatMap(group => group.tags.map(tag => tag.id)));

function goalCompatibility(left, right) {
  if (!goals.has(left) || !goals.has(right)) return goal_compatibility.missing_goal;
  return goal_compatibility.pairs[left][right];
}

function normalizeInterestTags(value) {
  let tags = value;
  if (typeof tags === 'string') {
    try {
      tags = JSON.parse(tags);
    } catch {
      throw ApiError.badRequest('Thẻ sở thích phải là danh sách mã hợp lệ.');
    }
  }
  if (!Array.isArray(tags)) throw ApiError.badRequest('Thẻ sở thích phải là danh sách mã hợp lệ.');
  if (tags.length > datingCatalog.max_interest_tags) {
    throw ApiError.badRequest(`Chọn tối đa ${datingCatalog.max_interest_tags} thẻ sở thích.`);
  }
  const distinct = new Set(tags);
  for (const tag of distinct) {
    if (!interests.has(tag)) throw ApiError.badRequest('Thẻ sở thích không hợp lệ.');
  }
  if (distinct.size !== tags.length) throw ApiError.badRequest('Danh sách thẻ sở thích có mục trùng.');
  return tags;
}

function datingCatalogPatch({ dating_goal, interest_tags }) {
  const patch = {};
  if (dating_goal !== undefined) {
    if (dating_goal === null || dating_goal === '') patch.dating_goal = null;
    else if (goals.has(dating_goal)) patch.dating_goal = dating_goal;
    else throw ApiError.badRequest('Mục tiêu hẹn hò không hợp lệ.');
  }
  if (interest_tags !== undefined) {
    patch.interest_tags = normalizeInterestTags(interest_tags);
    patch.interest_taxonomy_version = datingCatalog.taxonomy_version;
  }
  return patch;
}

function formatDatingCatalogFields(profile) {
  return {
    dating_goal: profile.dating_goal ?? null,
    interest_tags: profile.interest_tags ?? [],
    taxonomy_version: profile.interest_taxonomy_version ?? datingCatalog.taxonomy_version,
  };
}

function catalogInterestTags(tags) {
  return [...new Set((tags ?? []).filter(id => interests.has(id)))].slice(0, datingCatalog.max_interest_tags);
}

module.exports = { catalogInterestTags, datingCatalog, datingCatalogPatch, formatDatingCatalogFields, goalCompatibility };
