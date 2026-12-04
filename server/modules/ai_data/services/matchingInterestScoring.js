'use strict';

const { datingCatalog } = require('../../dating/helpers/datingCatalog');
const { readInterestScoring } = require('../../../config/matchingInterestScoring');

const dayMs = 24 * 60 * 60 * 1000;
const topicIds = new Set(datingCatalog.interest_groups.flatMap(group => group.tags.map(tag => tag.id)));
const validTopic = topic => topicIds.has(topic);
const controlKey = (source, topic) => source + '/' + topic;
const time = value => value instanceof Date ? value.getTime() : NaN;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function reduceRows(rows, asOf, policy) {
  const ordered = rows.filter(row => {
    const rule = policy.sources[row.source_type];
    return rule?.weight > 0 && row.taxonomy_version === datingCatalog.taxonomy_version
      && time(row.occurred_at) <= asOf && time(row.available_at) <= asOf && time(row.expires_at) > asOf
      && row.topic_ids.some(validTopic);
  }).sort((a, b) => policy.sources[b.source_type].weight - policy.sources[a.source_type].weight
    || b.occurred_at - a.occurred_at || compare(a.source_type, b.source_type) || compare(a.source_key, b.source_key)
    || compare(String(a.revision), String(b.revision)));
  const sources = new Set();
  const days = new Map();
  return ordered.filter(row => {
    // One post across posting and saving, one candidate across positive swipe retries.
    if (sources.has(row.source_key)) return false;
    const dayKey = row.source_type + '/' + Math.floor(row.occurred_at.getTime() / dayMs);
    const count = days.get(dayKey) ?? 0;
    if (count >= policy.sources[row.source_type].dayLimit) return false;
    sources.add(row.source_key);
    days.set(dayKey, count + 1);
    return true;
  });
}

function scoreInterestEvidence(userId, source, evidence, controls, asOf = new Date(), policy = readInterestScoring()) {
  const now = asOf.getTime();
  const byTopic = new Map();
  for (const row of reduceRows(evidence, now, policy)) {
    const tags = [...new Set(row.topic_ids.filter(validTopic))];
    const weight = policy.sources[row.source_type].weight;
    const ageDays = (now - row.occurred_at.getTime()) / dayMs;
    const mass = weight / tags.length * 2 ** (-ageDays / policy.halfLifeDays);
    for (const topic of tags) {
      const control = controls.get(controlKey(source, topic));
      if (control?.state === 'suppressed' || (control?.ignore_before && row.occurred_at <= control.ignore_before)) continue;
      const entry = byTopic.get(topic) ?? {
        mass: 0, sources: new Set(), count: 0, first: row.occurred_at, last: row.occurred_at,
        expiry: row.expires_at, epoch: row.consent_epoch, state: control?.state ?? 'normal',
      };
      entry.mass += mass;
      entry.sources.add(row.source_type);
      entry.count += 1;
      if (row.occurred_at < entry.first) entry.first = row.occurred_at;
      if (row.occurred_at > entry.last) entry.last = row.occurred_at;
      if (row.expires_at < entry.expiry) entry.expiry = row.expires_at;
      byTopic.set(topic, entry);
    }
  }
  return [...byTopic.entries()].map(([topic, entry]) => {
    // All currently allowed signals are positive, so weighted_signal_sum = evidence_mass.
    const score = entry.mass / (policy.smoothingConstant + entry.mass);
    const independentSources = entry.count;
    // Support depends on independent sources, without scaling evidence mass again.
    const confidence = independentSources / (independentSources + 2);
    return {
      user_id: userId,
      topic_id: topic,
      source_type: source === 'social' ? 'social_evidence' : 'dating_swipe',
      contributing_sources: [...entry.sources].sort(),
      interest_score: score,
      effective_score: score * (entry.state === 'reduced' ? policy.reducedMultiplier : 1),
      evidence_count: entry.count,
      independent_source_count: independentSources,
      confidence,
      first_observed_at: entry.first,
      last_observed_at: entry.last,
      calculated_at: asOf,
      expires_at: entry.expiry,
      consent_epoch: entry.epoch,
      taxonomy_version: datingCatalog.taxonomy_version,
      scoring_version: policy.version,
      state: entry.state,
      affinity_ready: independentSources >= policy.minimumIndependentSources,
    };
  }).sort((a, b) => b.effective_score - a.effective_score || compare(a.topic_id, b.topic_id));
}

module.exports = { controlKey, scoreInterestEvidence, validTopic };
