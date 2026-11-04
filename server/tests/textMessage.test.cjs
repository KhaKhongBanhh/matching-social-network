const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { validateText } = require('../modules/conversation/helpers/textMessage.helper');

test('TEXT validation trims edges, keeps multiline Vietnamese and counts Unicode code points', () => {
  const key = randomUUID();
  assert.deepEqual(validateText({ content: '  Chào bạn\nHẹn gặp lại 😊  ', client_message_id: key }), {
    content: 'Chào bạn\nHẹn gặp lại 😊', client_message_id: key,
  });
  assert.equal([...validateText({ content: '😊'.repeat(5000), client_message_id: key }).content].length, 5000);
  for (const content of ['', ' \n\t ', 3, null, {}, '😊'.repeat(5001)]) {
    assert.throws(() => validateText({ content, client_message_id: key }), { statusCode: 400 });
  }
});
test('REST requires a UUID send key; legacy sockets may omit it but cannot bypass TEXT validation', () => {
  for (const key of [undefined, '', 'other', {}, '../key']) {
    assert.throws(() => validateText({ content: 'hello', client_message_id: key }), { statusCode: 400 });
  }
  assert.equal(validateText({ content: 'hello' }, false).client_message_id, null);
  assert.throws(() => validateText({ content: 'hello', type: 'SYSTEM' }, false), { statusCode: 400 });
  assert.throws(() => validateText(null, false), { statusCode: 400 });
});
