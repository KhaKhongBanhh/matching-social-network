const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

const baseUrl = 'http://127.0.0.1:5173';

async function withSearchFixture(check) {
  const { models, sequelize } = localBackend();
  const { Op } = serverRequire('sequelize');
  const { generateAccessToken } = serverRequire('./modules/account/helpers/token.helper');
  const bcrypt = serverRequire('bcryptjs');
  const marker = randomUUID().slice(0, 12);
  const password = `Search-${randomUUID()}!`;
  const hash = await bcrypt.hash(password, 4);
  const accounts = [], conversations = [];

  async function addUser(label, name) {
    const accountId = randomUUID(), userId = randomUUID(), email = `search-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({
        account_id: accountId, email, username: `search-${marker}-${label}`,
        password_hash: hash, role: 'USER', is_active: true, is_email_verified: true,
      }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: name }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
    });
    accounts.push(accountId);
    return { accountId, userId, email, password, token: generateAccessToken({ accountId, userId, role: 'USER' }) };
  }

  async function make(type, members, name) {
    const row = await models.Conversation.create({ type, created_by: members[0].userId, name });
    conversations.push(row.conversation_id);
    await models.ConversationMember.bulkCreate(members.map((user, index) => ({
      user_id: user.userId, conversation_id: row.conversation_id, role: index === 0 ? 'ADMIN' : 'MEMBER',
    })));
    return row.conversation_id;
  }

  try {
    const viewer = await addUser('a', 'An QA'), peer = await addUser('b', 'Bình QA'), outsider = await addUser('c', 'Chi QA');
    const direct = await make('DIRECT', [viewer, peer]), group = await make('GROUP', [viewer, peer, outsider], 'Nhóm QA');
    const ids = Array.from({ length: 84 }, () => randomUUID()).sort();
    const baseTime = Date.now() - 120000;
    await models.Message.bulkCreate(ids.map((id, index) => ({
      message_id: id, conversation_id: direct, sender_id: index % 2 ? viewer.userId : peer.userId,
      createdAt: new Date(baseTime + (index < 24 ? 0 : index) * 1000),
      content: index < 24
        ? `Hẹn cà phê vào cuối tuần 😊 · ${index + 1}${index === 8 ? ' · 100%_xong' : ''}`.normalize(index === 8 ? 'NFD' : 'NFC')
        : `Chuyện hôm nay · ${index + 1}`,
    })));
    const groupRow = await models.Message.create({ conversation_id: group, sender_id: peer.userId, content: 'Cà phê trong nhóm' });
    const tombstone = await models.Message.create({ conversation_id: direct, sender_id: peer.userId, is_deleted: true, content: 'Cà phê đã thu hồi' });
    await models.Message.create({ conversation_id: direct, sender_id: peer.userId, type: 'SYSTEM', content: 'Cà phê hệ thống' });
    await check({ models, viewer, peer, outsider, direct, group, ids, groupRow, tombstone });
  } finally {
    try {
      await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: conversations } } });
      await models.Account.destroy({ where: { account_id: { [Op.in]: accounts } } });
      assert.equal(await models.Account.count({ where: { account_id: { [Op.in]: accounts } } }), 0);
    } finally { await sequelize.close(); }
  }
}

async function main() {
  const { createApiClient } = await import('../src/services/apiClient.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  await withSearchFixture(async ({ models, viewer, peer, outsider, direct, group, ids, groupRow, tombstone }) => {
    const api = person => createApiClient({ baseUrl: baseUrl + '/api', getAccessToken: () => person.token });
    const service = person => createMessageService(api(person));
    const own = service(viewer);
    const all = ids.slice(0, 24).reverse();
    const latest = await own.history(direct, null);
    assert.ok(latest.items.every(row => !all.includes(row.message_id)));
    const first = await own.search(direct, '  CÀ PHÊ  ', null);
    const second = await own.search(direct, 'cà phê', first.next);
    assert.deepEqual(first.items.map(row => row.message_id), all.slice(0, 20));
    assert.deepEqual(second.items.map(row => row.message_id), all.slice(20));
    assert.equal(second.next, null);
    assert.equal((await own.search(direct, '%_', null)).items[0].message_id, ids[8]);
    assert.equal((await own.search(direct, 'CÀ PHÊ', null)).items[15].snippet.match, 'cà phê');
    assert.equal((await own.search(group, 'cà phê', null)).items[0].message_id, groupRow.message_id);
    assert.deepEqual((await own.context(direct, ids[11])).map(row => row.message_id), ids.slice(1, 22));
    await assert.rejects(own.context(direct, tombstone.message_id), { status: 404 });
    await assert.rejects(own.context(group, ids[8]), { status: 404 });
    await assert.rejects(own.search(direct, 'cà phê', groupRow.message_id), { status: 400 });
    await assert.rejects(service(outsider).search(direct, 'cà phê', null), { status: 404 });
    await assert.rejects(service(outsider).context(direct, ids[8]), { status: 404 });
    await assert.rejects(own.search(direct, '😊'.repeat(201), null), { status: 400 });
    await assert.rejects(own.search(direct, '\0', null), { status: 400 });
    await own.edit(direct, ids[11], { expected_version: 0, content: 'Đã đổi địa điểm' });
    assert.equal((await own.search(direct, 'đổi địa điểm', null)).items[0].message_id, ids[11]);
    await own.recall(direct, ids[13]);
    await assert.rejects(own.context(direct, ids[13]), { status: 404 });
    assert.ok((await own.search(direct, 'cà phê', null)).items.every(row => ![ids[11], ids[13]].includes(row.message_id)));
    const clear = await api(viewer).request(`/v1/conversations/${direct}/messages`, { auth: true, method: 'DELETE' });
    assert.equal(clear.data.cleared, true);
    assert.deepEqual((await own.search(direct, 'cà phê', null)).items, []);
    await assert.rejects(own.context(direct, ids[8]), { status: 404 });
    assert.equal((await service(peer).search(direct, '%_', null)).items[0].message_id, ids[8]);
    await models.ConversationMember.destroy({ where: { conversation_id: group, user_id: outsider.userId } });
    await assert.rejects(service(outsider).context(group, groupRow.message_id), { status: 404 });
    assert.equal(await models.MessageReadReceipt.count({ where: { message_id: { [models.Message.sequelize.Sequelize.Op.in]: ids } } }), 0);
  });
  console.log('PASS: scoped message search, literal Unicode, tied timestamps, deep context, edit/recall, cleared history, membership, no read receipts and cleanup.');
}

module.exports = { withSearchFixture, baseUrl };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
