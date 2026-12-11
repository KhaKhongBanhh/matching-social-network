'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { projectConversation } = require('../modules/ai_data/services/matchingOutcome.service');

const link = { actor_id: 'first', subject_id: 'second', matched_at: new Date('2026-01-01T01:00:00Z') };
const t = hours => new Date(link.matched_at.getTime() + hours * 3600000);
const send = (actor, id, hours, type = 'TEXT') => ({
  event_type: 'human_message_sent', actor_id: actor, message_id: id, occurred_at: t(hours), message_type: type,
});
const recall = (actor, id, hours) => ({ ...send(actor, id, hours), event_type: 'human_message_recalled' });

test('two-way outcome filters before-match, future, post-window, SYSTEM and third-party metadata', () => {
  const oneWay = [
    send('first', 'a', 1), send('second', 'before', -1), send('second', 'system', 1, 'SYSTEM'),
    send('second', 'late', 169, 'IMAGE'), send('third', 'outside', 2, 'IMAGE'),
  ];
  const ongoing = projectConversation(link, oneWay, t(24));
  assert.equal(ongoing.conversation_status, 'immature');
  assert.deepEqual(ongoing.first_actor_message_at, t(1));
  assert.equal(ongoing.first_subject_message_at, null);
  assert.equal(ongoing.two_way_at, null);
  assert.deepEqual(ongoing.observation_ends_at, t(168));
  assert.equal(projectConversation(link, oneWay, t(168)).conversation_status, 'negative');
  assert.equal(projectConversation(link, oneWay, t(168), true).conversation_status, 'immature');
  const boundary = projectConversation(link, [...oneWay, send('second', 'edge', 168, 'VIDEO')], t(168));
  assert.equal(boundary.conversation_status, 'positive');
  assert.deepEqual(boundary.two_way_at, t(168));
});

test('recall removes original send even out of order, with fallback to next evidence', () => {
  const first = send('first', 'a', 1, 'TEXT');
  const second = send('second', 'b', 2, 'IMAGE');
  const recallSecond = recall('second', 'b', 50);
  const fallback = send('second', 'c', 8, 'FILE');
  const rows = [recallSecond, fallback, second, first, second, recallSecond];
  assert.deepEqual(projectConversation(link, rows, t(24)).two_way_at, t(2));
  assert.deepEqual(projectConversation(link, rows, t(99)).two_way_at, t(8));
  assert.equal(projectConversation(link, rows.filter(row => row !== fallback), t(99)).conversation_status, 'immature');
  assert.equal(projectConversation(link, rows.filter(row => row !== fallback), t(169)).conversation_status, 'negative');
});
