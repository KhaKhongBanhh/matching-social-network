'use strict';

// Apply after eligibility filters. Existing order resolves equal interest counts.
function rankBySharedInterests(ranked) {
  return ranked.slice().sort((a, b) =>
    Number(b.features.reversePreference === true) - Number(a.features.reversePreference === true) ||
    (b.features.normalizedSharedTags ?? b.features.sharedTags).length -
      (a.features.normalizedSharedTags ?? a.features.sharedTags).length);
}

module.exports = { rankBySharedInterests };
