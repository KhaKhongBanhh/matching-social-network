const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.PROFILE_MEDIA_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Only local API/proxy allowed.');
  const { sequelize, models } = localBackend();
  const sharp = serverRequire('sharp'), bcrypt = serverRequire('bcryptjs');
  const { managedFolder } = serverRequire('./modules/account/helpers/profileImage.helper');
  const { UPLOAD_ROOT, deleteFile } = serverRequire('./utils/fileStorage');
  const AccountService = serverRequire('./modules/account/services/account.service');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const fixtures = [], sessions = [];
  const password = `Media-${randomUUID()}!`;
  const png = await sharp({ create: { width: 640, height: 480, channels: 3, background: '#77966b' } }).png().toBuffer();
  const file = () => new File([png], 'profile.png', { type: 'image/png' });
  const asset = url => fetch(new URL(url, target.origin));
  const getUser = async session => (await session.request('/v1/account/me', { auth: true })).data.user;
  async function makeIdentity(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `profile-media-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: accountId, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Media ${label}` }, { transaction });
    });
    const identity = { accountId, userId, email }; fixtures.push(identity);
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      } });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    return { ...identity, session };
  }
  async function put(session, kind, files = [file()], extra = null) {
    const form = new FormData(); files.forEach(item => form.append(kind, item, item.name));
    if (extra) form.set('user_id', extra);
    return (await session.request(`/v1/account/me/${kind}`, { method: 'PUT', auth: true, body: form })).data;
  }
  const remove = async (session, kind) => (await session.request(`/v1/account/me/${kind}`, { method: 'DELETE', auth: true })).data;
  async function ownFiles(userId, kind) {
    const folder = managedFolder(userId, kind);
    const names = await fs.readdir(path.join(UPLOAD_ROOT, folder)).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
    return names.filter(name => /^\d+-[a-f0-9]{16}\.webp$/.test(name)).map(name => `/uploads/${folder}/${name}`);
  }
  try {
    const owner = await makeIdentity('owner'), other = await makeIdentity('other');
    assert.equal((await fetch(`${baseUrl}/v1/account/me/avatar`, { method: 'PUT' })).status, 401);
    assert.equal((await fetch(`${baseUrl}/v1/account/me/cover`, { method: 'DELETE' })).status, 401);
    const first = await put(owner.session, 'avatar'); const firstUrl = first.avatar_url;
    assert.equal(first.user_id, owner.userId); assert.ok(firstUrl.startsWith(`/uploads/${managedFolder(owner.userId, 'avatar')}/`));
    const response = await asset(firstUrl); assert.equal(response.status, 200); assert.match(response.headers.get('content-type'), /^image\/webp/);
    const normalized = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    assert.equal(normalized.format, 'webp'); assert.equal(normalized.width, 480); assert.equal(normalized.height, 480); assert.equal(normalized.exif, undefined);
    const cover = await put(owner.session, 'cover'); assert.equal((await getUser(owner.session)).cover_url, cover.cover_url);
    assert.equal((await getUser(owner.session)).avatar_url, firstUrl);
    console.log('PASS: protected routes, managed WebP URLs/assets, decoded/cropped output, separate avatar and cover persistence.');

    const initialFiles = await ownFiles(owner.userId, 'avatar');
    for (const bad of [new File([], 'empty.png', { type: 'image/png' }), new File(['bad bytes'], 'fake.png', { type: 'image/png' }),
      new File([png], 'wrong.jpg', { type: 'image/jpeg' }), new File([png], 'video.mp4', { type: 'video/mp4' }),
      new File([png], 'x.gif', { type: 'image/gif' }), new File([Buffer.alloc(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })]) {
      await assert.rejects(put(owner.session, 'avatar', [bad]), { status: 400 });
    }
    await assert.rejects(put(owner.session, 'avatar', []), { status: 400 });
    await assert.rejects(put(owner.session, 'avatar', [file(), file()]), { status: 400 });
    await assert.rejects(put(owner.session, 'avatar', [file()], other.userId), { status: 400 });
    const wrongField = new FormData(); wrongField.append('cover', file());
    await assert.rejects(owner.session.request('/v1/account/me/avatar', { auth: true, method: 'PUT', body: wrongField }), { status: 400 });
    assert.deepEqual(await ownFiles(owner.userId, 'avatar'), initialFiles);
    assert.equal((await getUser(owner.session)).avatar_url, firstUrl); assert.equal((await asset(firstUrl)).status, 200);
    const foreign = await put(other.session, 'avatar');
    await models.User.update({ avatar_url: foreign.avatar_url }, { where: { user_id: owner.userId } });
    await remove(owner.session, 'avatar'); assert.equal((await asset(foreign.avatar_url)).status, 200);
    await models.User.update({ avatar_url: firstUrl }, { where: { user_id: owner.userId } });
    const foreignSnapshot = await getUser(other.session);
    const replaced = await put(owner.session, 'avatar');
    assert.equal((await asset(firstUrl)).status, 404); assert.equal((await asset(replaced.avatar_url)).status, 200);
    assert.equal((await getUser(other.session)).avatar_url, foreignSnapshot.avatar_url);
    console.log('PASS: empty/spoofed/corrupt/oversized/unsupported/multiple/wrong-field inputs rejected; old files retained on failure; replacement and foreign-file isolation.');

    const hook = `media-rollback-${randomUUID()}`; let failedUrl;
    models.User.addHook('afterUpdate', hook, user => {
      if (user.user_id !== owner.userId) return;
      failedUrl = user.avatar_url; throw new Error('Intentional media rollback');
    });
    try {
      await assert.rejects(AccountService.updateAvatar(owner.userId, { buffer: png, mimetype: 'image/png' }), /Intentional media rollback/);
      assert.equal((await getUser(owner.session)).avatar_url, replaced.avatar_url);
      assert.equal((await asset(replaced.avatar_url)).status, 200); assert.equal((await asset(failedUrl)).status, 404);
      await assert.rejects(AccountService.updateAvatar(owner.userId, null), /Intentional media rollback/);
    } finally { models.User.removeHook('afterUpdate', hook); }
    assert.equal((await getUser(owner.session)).avatar_url, replaced.avatar_url); assert.equal((await asset(replaced.avatar_url)).status, 200);
    console.log('PASS: forced update/remove rollback preserves old DB value/file and cleans only the new upload.');

    const writes = await Promise.all([put(owner.session, 'avatar'), put(owner.session, 'avatar')]);
    let current = await getUser(owner.session);
    assert.ok(writes.some(item => item.avatar_url === current.avatar_url)); assert.equal((await asset(current.avatar_url)).status, 200);
    for (const write of writes) if (write.avatar_url !== current.avatar_url) assert.equal((await asset(write.avatar_url)).status, 404);
    assert.deepEqual(await ownFiles(owner.userId, 'avatar'), [current.avatar_url]);
    const both = await Promise.all([put(owner.session, 'avatar'), put(owner.session, 'cover')]); current = await getUser(owner.session);
    assert.equal(current.avatar_url, both[0].avatar_url); assert.equal(current.cover_url, both[1].cover_url);
    for (let i = 0; i < 3; i++) {
      await Promise.all([put(owner.session, 'avatar'), remove(owner.session, 'avatar')]); current = await getUser(owner.session);
      assert.deepEqual(await ownFiles(owner.userId, 'avatar'), current.avatar_url ? [current.avatar_url] : []);
      if (current.avatar_url) assert.equal((await asset(current.avatar_url)).status, 200);
    }
    const oldCover = current.cover_url;
    const deleted = await remove(owner.session, 'cover'); assert.equal(deleted.cover_url, null);
    assert.equal((await asset(oldCover)).status, 404); assert.equal((await remove(owner.session, 'cover')).cover_url, null);
    await models.User.update({ avatar_url: `data:image/png;base64,${png.toString('base64')}` }, { where: { user_id: owner.userId } });
    assert.equal((await remove(owner.session, 'avatar')).avatar_url, null);
    console.log('PASS: concurrent replacements/slots and three upload/remove races retain exactly the referenced files; delete is repeatable; legacy base64 clears.');
    await owner.session.reloadUser();
    await owner.session.updateUserMedia('avatar', file());
    assert.ok(owner.session.getSnapshot().user.avatar_url);
    await owner.session.updateUserMedia('cover', file());
    const media = owner.session.getSnapshot().user;
    await owner.session.updateUser({ bio: 'Keep photo after basic edit' });
    assert.equal(owner.session.getSnapshot().user.avatar_url, media.avatar_url);
    assert.equal(owner.session.getSnapshot().user.cover_url, media.cover_url);
    await owner.session.restore({ retry: true });
    assert.equal(owner.session.getSnapshot().user.avatar_url, media.avatar_url);
    await owner.session.updateUserMedia('avatar', null); await owner.session.updateUserMedia('cover', null);
    assert.equal(owner.session.getSnapshot().user.avatar_url, null); assert.equal(owner.session.getSnapshot().user.cover_url, null);
    console.log('PASS: frontend media session sync, basic-edit isolation, restoration and removal match real API state.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      for (const fixture of fixtures) {
        for (const kind of ['avatar', 'cover']) for (const url of await ownFiles(fixture.userId, kind)) await deleteFile(url);
        assert.equal(await models.Account.destroy({ where: { account_id: fixture.accountId, email: fixture.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: fixture.userId } }), 0);
      }
      console.log('CLEANUP: exact temporary accounts/users and their managed image files removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Profile media integration failed:', error.message); process.exitCode = 1; });
