const { Op, Sequelize } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const { suggestions } = require('../../../config/matchingPolicy');
const { adultBirthDate, eligibleAccount, getBirthDateRange } = require('./dating.helper');
const { regionDistances } = require('./datingRegions');
const { suspendedProfileIds } = require('./suspension');

function eligibleUser(as, attributes, where = {}) {
  return {
    model: models.User, as, attributes, required: true,
    where: { date_of_birth: adultBirthDate(), ...where }, include: [eligibleAccount()],
  };
}

// The same viewer criteria apply when serving a Discover card and accepting a new swipe on it.
function discoveryFilters(profile) {
  const preference = profile.preference;
  const minAge = Math.max(preference?.min_age ?? suggestions.minimumAge, suggestions.minimumAge);
  const { latest, earliest } = getBirthDateRange(minAge, preference?.max_age ?? null);
  const userWhere = { date_of_birth: { [Op.lte]: latest, ...(earliest && { [Op.gte]: earliest }) } };
  if (preference?.preferred_gender && preference.preferred_gender !== 'ANY') {
    userWhere.gender = preference.preferred_gender;
  }
  const distances = regionDistances(profile.region_code);
  const profileWhere = {};
  if (preference?.distance_filter_enabled) {
    const radius = preference.max_distance_km ?? suggestions.fallbackRadiusKm;
    const nearbyCodes = [...distances].filter(([, km]) => km <= radius).map(([code]) => code);
    profileWhere.region_code = { [Op.in]: nearbyCodes };
  }
  return { userWhere, profileWhere, distances };
}

// The card query binds $viewer. Apply exclusions before ordering and limiting, in one DB snapshot.
const availableCandidate = Sequelize.literal(`
  "DatingProfile"."user_id" <> $viewer
  AND "DatingProfile"."dating_profile_id" NOT IN ${suspendedProfileIds}
  AND NOT EXISTS (SELECT 1 FROM friend.user_blocks b WHERE
    (b.blocker_id = $viewer AND b.blocked_id = "DatingProfile"."user_id")
    OR (b.blocked_id = $viewer AND b.blocker_id = "DatingProfile"."user_id"))
  AND NOT EXISTS (SELECT 1 FROM dating.dating_matches m WHERE
    (m.user_id_1 = $viewer AND m.user_id_2 = "DatingProfile"."user_id")
    OR (m.user_id_2 = $viewer AND m.user_id_1 = "DatingProfile"."user_id"))
  AND NOT EXISTS (SELECT 1 FROM dating.swipe_interactions s WHERE
    (s.swiper_id = $viewer AND s.swiped_id = "DatingProfile"."user_id")
    OR (s.swiped_id = $viewer AND s.swiper_id = "DatingProfile"."user_id" AND s.direction = 'LEFT'))`);

module.exports = { availableCandidate, discoveryFilters, eligibleUser };
