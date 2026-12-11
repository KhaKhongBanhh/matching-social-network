'use strict';

const { createCipheriv, createDecipheriv, createHmac, randomBytes } = require('node:crypto');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { catalogInterestTags } = require('./datingCatalog');

const scopes = ['dating_personalization', 'evaluation_training'];
const surfaces = ['DISCOVER', 'INCOMING_LIKES_GRID', 'INCOMING_LIKES_DETAIL'];
const uuidPattern = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const tokenPrefix = 'mp2.';
const clearBytes = 512;
const formatBytes = new Map([['mp1.', 384], [tokenPrefix, clearBytes]]);

function domainKey(domain) {
  return createHmac('sha256', process.env.JWT_ACCESS_SECRET).update('gan-matching-m5/' + domain).digest();
}

// Deterministic within a presentation. A keyed digest also keeps identifiers
// unguessable when the batch is visible and subject IDs come from a small set.
function stableId(...parts) {
  const bytes = createHmac('sha256', domainKey('identity')).update(JSON.stringify(parts)).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 0x40;
  bytes[8] = (bytes[8] & 63) | 0x80;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function binding(prefix, actor, subject, surface) {
  return Buffer.from(JSON.stringify([prefix, actor, subject, surface]));
}

function sealPresentation(context, epochs, now = Date.now(), observedTags = []) {
  const { actor_id, subject_id, surface, authorization_at } = context;
  const data = [
    context.presentation_id, context.slate_id, context.request_id, context.session_id ?? null,
    context.position, context.policy_version, context.feature_version ?? null, context.taxonomy_version ?? null,
    context.sampling_probability ?? null, authorization_at.getTime(), now,
    now + readMatchingRetention().presentationTokenMs, ...scopes.map(scope => epochs[scope] ?? null),
    // Candidate declarations only cross into the learning source with both
    // dating grants at serve time, and only after a positive committed swipe.
    epochs.dating_personalization ? catalogInterestTags(observedTags) : [],
  ];
  // Fixed-length plaintext prevents learning a participant's consent from the
  // size of a card token. IDs in AAD bind the token without storing them in it.
  const serialized = JSON.stringify(data);
  if (Buffer.byteLength(serialized) > clearBytes) throw new Error('Invalid presentation context size');
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', domainKey('token'), nonce);
  cipher.setAAD(binding(tokenPrefix, actor_id, subject_id, surface));
  const ciphertext = Buffer.concat([cipher.update(serialized.padEnd(clearBytes)), cipher.final()]);
  return tokenPrefix + Buffer.concat([nonce, ciphertext, cipher.getAuthTag()]).toString('base64url');
}

function openPresentation(token, actor, subject, surface, now = Date.now(), occurredAt = now) {
  if (typeof token !== 'string' || !surfaces.includes(surface)) return null;
  const prefix = token.slice(0, tokenPrefix.length);
  const byteLength = formatBytes.get(prefix);
  if (!byteLength || token.length !== prefix.length + Math.ceil((12 + byteLength + 16) * 4 / 3)) return null;
  const encoded = token.slice(prefix.length);
  const bytes = Buffer.from(encoded, 'base64url');
  if (bytes.toString('base64url') !== encoded) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', domainKey('token'), bytes.subarray(0, 12));
    decipher.setAAD(binding(prefix, actor, subject, surface));
    decipher.setAuthTag(bytes.subarray(-16));
    const data = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString('utf8'));
    const [presentation_id, slate_id, request_id, session_id, position, policy_version, feature_version,
      taxonomy_version, sampling_probability, rankedAt, issuedAt, expiresAt, datingGrant, evaluationGrant, tags] = data;
    if (!Number.isFinite(occurredAt) || occurredAt < issuedAt || occurredAt > now
      || expiresAt <= now || now - issuedAt >= readMatchingRetention().presentationTokenMs) return null;
    return {
      actor_id: actor, subject_id: subject, surface, presentation_id, slate_id, request_id, position, policy_version,
      ...(session_id && { session_id }), ...(feature_version && { feature_version }), ...(taxonomy_version && { taxonomy_version }),
      ...(sampling_probability != null && { sampling_probability }), authorization_at: new Date(rankedAt),
      expected_epochs: Object.fromEntries(scopes.flatMap((scope, index) => {
        const grant = [datingGrant, evaluationGrant][index];
        return grant ? [[scope, grant]] : [];
      })),
      ...(datingGrant && tags?.length && { captured_interest_tags: catalogInterestTags(tags) }),
    };
  } catch {
    return null;
  }
}

module.exports = { stableId, sealPresentation, openPresentation, uuidPattern, surfaces };
