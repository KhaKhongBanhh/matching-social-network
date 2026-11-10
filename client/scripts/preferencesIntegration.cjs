const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize'), bcrypt = serverRequire('bcryptjs'), express = serverRequire('express');
  const app = express();
  app.use(express.json()); app.use(serverRequire('cookie-parser')());
  app.use('/api/v1/auth', serverRequire('./modules/account/routes/auth.routes'));
  app.use('/api/v1/account', serverRequire('./modules/account/routes/account.routes'));
  app.use('/api/v1/friends', serverRequire('./modules/friend/routes/friend.routes'));
  app.use('/api/v1/notifications', serverRequire('./modules/notification/routes/notification.routes'));
  app.use((error, req, res, next) => { void next; res.status(error.statusCode || 500).json({ success: false, message: error.message }); });
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createPreferenceService, NOTIFICATION_OPTIONS } = await import('../src/features/settings/preferenceService.js');
  const { createPreferenceStore } = await import('../src/features/settings/preferenceStore.js');
  const NotificationService = serverRequire('./modules/notification/services/notification.service');
  const { SETTING_BY_TYPE } = serverRequire('./modules/notification/helpers/notification.helper');
  const ids = [], sessions = [], password = 'PreferencesTest123!';
  const deliveries = [];
  const savedLog = NotificationService.logDelivery;
  NotificationService.logDelivery = (...args) => { deliveries.push(args); };
  async function identity(label) {
    const id = randomUUID(); ids.push(id);
    await models.Account.create({ account_id: id, username: `pref_${id}`, email: `pref-${id}@example.test`, password_hash: await bcrypt.hash(password, 4), is_active: true, is_email_verified: true });
    await models.User.create({ user_id: id, account_id: id, full_name: label, bio: 'Visible bio' });
    await models.UserProfile.create({ user_id: id, privacy_level: 'PUBLIC', work: 'Fixture work' });
    let cookie = '';
    const session = createAuthSession({ baseUrl, signedOut: { get: () => true, set: () => {} }, fetchImpl: async (url, options) => {
      const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
      const response = await fetch(url, { ...options, headers });
      for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
      return response;
    } });
    sessions.push(session); await session.restore(); await session.login({ email: `pref-${id}@example.test`, password });
    return { id, session, api: (path, options) => session.request('/v1/' + path, { ...options, auth: true }) };
  }
  try {
    const owner = await identity('Owner'), friend = await identity('Friend'), stranger = await identity('Stranger');
    const request = (await owner.api('friends/requests', { method: 'POST', body: { receiver_id: friend.id } })).data;
    await friend.api('friends/requests/' + request.request_id + '/accept', { method: 'PUT' });
    const privacy = createPreferenceService(owner.session, 'privacy');
    for (const level of ['PUBLIC', 'FRIENDS', 'PRIVATE']) {
      const store = createPreferenceStore(privacy);
      await store.start(); store.edit('privacy_level', level); await store.save(); store.dispose();
      assert.equal(owner.session.getSnapshot().profile.privacy_level, level);
      assert.equal((await privacy.read()).privacy_level, level);
      for (const viewer of [owner, friend, stranger]) {
        const details = viewer === owner || level === 'PUBLIC' || (level === 'FRIENDS' && viewer === friend);
        const result = (await viewer.api('account/users/' + owner.id)).data;
        assert.equal(result.visibility.can_view_details, details);
        assert.equal(result.visibility.can_view_bio, details || level === 'FRIENDS');
        if (details) assert.equal((await viewer.api('friends/users/' + owner.id)).meta.total_items, 1);
        else await assert.rejects(viewer.api('friends/users/' + owner.id), { status: 403 });
      }
    }
    await assert.rejects(owner.api('account/me/privacy', { method: 'PUT', body: { privacy_level: 'INVALID' } }), { status: 400 });
    const notifications = createPreferenceService(owner.session, 'notifications');
    const all = await notifications.read(); assert.ok(Object.values(all).every(value => value === true));
    for (const option of NOTIFICATION_OPTIONS) {
      const store = createPreferenceStore(notifications); await store.start(); store.edit(option.value, false); await store.save(); store.dispose();
      for (const [type] of Object.entries(SETTING_BY_TYPE).filter(([, setting]) => setting === option.value)) {
        const before = await models.Notification.count({ where: { recipient_id: owner.id } });
        assert.equal(await NotificationService.create({ recipientId: owner.id, senderId: stranger.id, type, title: 'Disabled fixture' }), null);
        assert.equal(await models.Notification.count({ where: { recipient_id: owner.id } }), before);
      }
      assert.equal((await notifications.read())[option.value], false);
      await notifications.save({ [option.value]: true });
      for (const [type] of Object.entries(SETTING_BY_TYPE).filter(([, setting]) => setting === option.value)) {
        assert.ok(await NotificationService.create({ recipientId: owner.id, senderId: stranger.id, type, title: 'Enabled fixture' }));
      }
    }
    const full = (await owner.api('notifications/settings')).data;
    assert.equal(full.push_enabled, true); assert.equal(full.email_enabled, true);
    assert.deepEqual(await createPreferenceService(stranger.session, 'notifications').read(), all);
    await assert.rejects(owner.api('notifications/settings', { method: 'PUT', body: { messages: 'false' } }), { status: 400 });
    const changes = await Promise.all([notifications.save({ messages: false }), notifications.save({ post_likes: false })]);
    assert.equal(changes.length, 2);
    const final = await notifications.read(); assert.equal(final.messages, false); assert.equal(final.post_likes, false);
    assert.ok(deliveries.length >= 9);
    console.log('PASS: privacy form/store/API enforce three privacy levels for owner/friend/stranger; notification groups suppress new entries when disabled, preserve existing entries and other channels, isolate accounts and merge partial concurrent updates.');
  } finally {
    NotificationService.logDelivery = savedLog;
    for (const session of sessions) await session.logout();
    const matching = { [Op.in]: ids };
    await models.Notification.destroy({ where: { recipient_id: matching } });
    await models.FriendRequest.destroy({ where: { [Op.or]: [{ sender_id: matching }, { receiver_id: matching }] } });
    await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: matching }, { user_id_2: matching }] } });
    await models.UserNotificationSetting.destroy({ where: { user_id: matching } });
    await models.RefreshToken.destroy({ where: { account_id: matching } });
    await models.Account.destroy({ where: { account_id: matching } });
    assert.equal(await models.User.count({ where: { user_id: matching } }), 0);
    assert.equal(await models.RefreshToken.count({ where: { account_id: matching } }), 0);
    await new Promise(resolve => server.close(resolve)); await sequelize.close();
    console.log('CLEANUP: only three preference fixtures and their notifications/relationships/settings/sessions removed. Delivery logs captured in-process.');
  }
}
main().catch(error => { console.error('Preferences integration failed:', error.message); process.exitCode = 1; });
