const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validationResult } = require('express-validator');
const { updateProfileValidator } = require('../modules/account/validators/account.validator');

async function validate(body) {
  const req = { body };
  for (const rule of updateProfileValidator) await rule.run(req);
  return { body: req.body, errors: validationResult(req).array() };
}

test('optional detail text trims, clears null/empty and retains omitted fields', async () => {
  assert.deepEqual(await validate({}), { body: {}, errors: [] });
  for (const value of [null, '', '  ']) {
    const result = await validate({ phone_number: value, relationship_status: value, education: value, work: value });
    assert.deepEqual(result.errors, []);
    assert.ok(Object.values(result.body).every(item => item === null));
  }
  const result = await validate({ phone_number: ' +84 (90) 123-456 ', education: ' Đại học ', work: ' Thiết kế ', relationship_status: ' Độc thân ' });
  assert.deepEqual(result.errors, []);
  assert.equal(result.body.education, 'Đại học'); assert.equal(result.body.phone_number, '+84 (90) 123-456');
});

test('detail fields reject coercion and enforce database/Unicode limits', async () => {
  for (const field of ['phone_number', 'education', 'work', 'relationship_status']) {
    for (const value of [42, true, [], {}, ['text']]) assert.ok((await validate({ [field]: value })).errors.length, `${field}: ${JSON.stringify(value)}`);
  }
  for (const value of ['abc', '---', '+()']) assert.ok((await validate({ phone_number: value })).errors.length);
  assert.deepEqual((await validate({ education: '🌿'.repeat(500), work: '🌿'.repeat(500), relationship_status: '🌿'.repeat(50), phone_number: '1'.repeat(20) })).errors, []);
  for (const [field, length] of [['education', 501], ['work', 501], ['relationship_status', 51], ['phone_number', 21]]) {
    assert.ok((await validate({ [field]: '1'.repeat(length) })).errors.length, field);
  }
});

test('interests normalize NFC/whitespace, clear via array and enforce unique 10 by 40', async () => {
  assert.deepEqual(await validate({ interests: [] }), { body: { interests: [] }, errors: [] });
  const result = await validate({ interests: ['  Cà   phê ', '🌿'.repeat(40)] });
  assert.deepEqual(result.errors, []); assert.equal(result.body.interests[0], 'Cà phê');
  assert.deepEqual((await validate({ interests: Array.from({ length: 10 }, (_, i) => `Sở thích ${i}`) })).errors, []);
  for (const interests of [null, {}, 'Music', [null], [42], [''], [' '], ['🌿'.repeat(41)], ['Music', ' music '], ['Cà phê', 'Cà phê'], Array.from({ length: 11 }, (_, i) => `${i}`)]) {
    const errors = (await validate({ interests })).errors;
    assert.ok(errors.length, JSON.stringify(interests)); assert.equal(errors[0].path, 'interests');
  }
});

test('whole detail payload must be a JSON object', async () => {
  for (const body of [null, [], 'text', 42]) assert.ok((await validate(body)).errors.length);
});
