'use strict';

const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;

function duration(env, name, fallback, unitMs) {
  const raw = env[name] ?? String(fallback);
  const value = Number(raw);
  // A bad deployment configuration should never silently extend retention.
  if (!/^\d+$/.test(raw) || value < 1 || !Number.isSafeInteger(value * unitMs)) {
    throw new Error(name + ' must be a positive whole duration');
  }
  return value * unitMs;
}

function readMatchingRetention(env = process.env) {
  const rawBehaviorMs = duration(env, 'MATCHING_RAW_EVENTS_DAYS', 90, dayMs);
  return Object.freeze({
    presentationTokenMs: duration(env, 'MATCHING_PRESENTATION_TOKEN_HOURS', 24, hourMs),
    processedOutboxMs: duration(env, 'MATCHING_PROCESSED_OUTBOX_HOURS', 72, hourMs),
    rawBehaviorMs,
    behavioralEvidenceMaxMs: Math.min(rawBehaviorMs, duration(env, 'MATCHING_BEHAVIORAL_EVIDENCE_DAYS', 90, dayMs)),
    activeDataDeletionTargetMs: duration(env, 'MATCHING_ACTIVE_DELETION_HOURS', 24, hourMs),
    dynamicInterestProfile: 'RECOMPUTE_FROM_VALID_EVIDENCE',
    trainingDatasets: 'INHERIT_SOURCE_EXPIRIES',
  });
}

module.exports = { readMatchingRetention };
