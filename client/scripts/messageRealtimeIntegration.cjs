const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const { io } = await import('socket.io-client');
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { createThreadReader } = await import('../src/features/messages/threadReader.js');
  const marker = `live-${randomUUID()}`, fixtures = [], sessions = [], convIds = [];
  const password = `Live-${randomUUID()}!`;
  const sockets = [], runtimes = [], readers = [];
  async function until(check, label) { const start=Date.now(); while(!await check()) { if(Date.now()-start>10000)throw Error('Timeout: '+label); await new Promise(done=>setTimeout(done,20)); } }
  function runtime(client, hook = () => {}) { const value = createMessageRealtime(client.session, options => { const socket=io('http://127.0.0.1:5173',{...options,transports:['websocket']}); sockets.push(socket); hook(socket); return socket; }); runtimes.push(value); return value; }

  async function client(label, short = false) {
    const accountId = randomUUID(), userId = randomUUID(), email = `live-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `${marker} ${label}` }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true, refreshes = 0;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        if (url.endsWith('/refresh-token')) refreshes++;
        let response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        if(short && url.endsWith('/login') && response.ok) { const payload=await response.json(); payload.data.access_token=serverRequire('jsonwebtoken').sign({accountId,userId,role:'USER'},process.env.JWT_ACCESS_SECRET,{expiresIn:3}); response=Response.json(payload); }
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const api = (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options });
    return { session, api, userId, accountId, get refreshes() { return refreshes; } };
  }
  try {
    const viewer = await client('A'), peer = await client('B'), outsider = await client('C');
    for (const type of ['DIRECT', 'GROUP']) {
      const conv = await models.Conversation.create({ type, name: type === 'GROUP' ? marker : null, created_by: viewer.userId });
      convIds.push(conv.conversation_id);
      await models.ConversationMember.bulkCreate([viewer, peer].map(row => ({ conversation_id: conv.conversation_id, user_id: row.userId })));
    }
    const [id, group] = convIds, path = `conversations/${id}`;
    const send = (thread, content, who=viewer) => who.api(`conversations/${thread}/messages`, { method:'POST', body:{content,client_message_id:randomUUID()} });
    const service = createMessageService(peer.session), reader = createThreadReader(service,id); readers.push(reader);
    const initial = await models.Message.create({conversation_id:id,sender_id:viewer.userId,content:'anchor',createdAt:new Date('2026-01-01T00:00:00Z')});
    await reader.start(); await reader.sync();
    const peerEvents=[], outsiderEvents=[], secondEvents=[];
    const live=runtime(peer), outsideLive=runtime(outsider), second=runtime(peer);
    live.listen(event=>{peerEvents.push(event);if(event.kind!=='read' && (!event.conversation_id || event.conversation_id===id))return reader.sync();});
    outsideLive.listen(event=>outsiderEvents.push(event)); second.listen(event=>secondEvents.push(event));
    live.start();outsideLive.start();second.start();
    await until(()=>runtimes.every(value=>value.getSnapshot().status==='connected'),'three real socket connections through Vite WebSocket proxy');
    await assert.rejects(outsider.api(`${path}/messages`,{query:{after:initial.message_id}}),{status:404});
    await assert.rejects(peer.api(`${path}/messages`,{query:{after:initial.message_id,cursor:initial.message_id}}),{status:400});
    const sent=(await send(id,'Live TEXT')).data;
    await until(()=>reader.getSnapshot().items.some(row=>row.message_id===sent.message_id),'live REST sync');
    assert.ok(peerEvents.some(event=>event.conversation_id===id && event.kind==='messages'));
    assert.equal(outsiderEvents.filter(event=>event.conversation_id===id).length,0);
    assert.deepEqual(Object.keys(peerEvents.find(event=>event.conversation_id===id)).sort(),['conversation_id','kind']);
    await send(group,'Group TEXT'); await until(()=>peerEvents.some(event=>event.conversation_id===group),'group invalidation');
    // A missed interval larger than one page, all with exactly tied timestamps.
    const transport=sockets[0];transport.disconnect();
    const tiedAt=new Date();
    const missed=await models.Message.bulkCreate(Array.from({length:75},(_,i)=>({conversation_id:id,sender_id:viewer.userId,content:'missed '+i,createdAt:tiedAt})));
    live.reconnect();
    await until(()=>reader.getSnapshot().items.length===77,'75-message reconnect catch-up');
    const expected=await models.Message.findAll({where:{conversation_id:id},attributes:['message_id'],order:[['createdAt','ASC'],['message_id','ASC']],raw:true});
    assert.deepEqual(reader.getSnapshot().items.map(row=>row.message_id),expected.map(row=>row.message_id));
    await Promise.all([reader.sync(),reader.sync(),reader.sync()]);assert.equal(reader.getSnapshot().items.length,77);
    const own=(await send(id,'peer sends while receiving',peer)).data; reader.mergeConfirmed(own);await reader.sync();
    assert.equal(reader.getSnapshot().items.filter(row=>row.message_id===own.message_id).length,1);
    const beforeRead=secondEvents.filter(event=>event.kind==='read').length;
    const ids=missed.slice(0,10).map(row=>row.message_id);
    await service.acknowledge(id,ids);await until(()=>secondEvents.filter(event=>event.kind==='read').length>beforeRead,'read sync to another same-user tab');
    const afterRead=secondEvents.filter(event=>event.kind==='read').length;
    await service.acknowledge(id,ids);await new Promise(done=>setTimeout(done,100));
    assert.equal(secondEvents.filter(event=>event.kind==='read').length,afterRead,'idempotent read must not create an event loop');
    // Block affects only the live route; historical policy remains as before.
    await viewer.api('friends/block',{method:'POST',body:{blocked_id:peer.userId}});
    await until(()=>reader.getSnapshot().syncError?.status===403,'block stops live sync');
    assert.ok((await peer.api(`${path}/messages`)).data.length);
    await viewer.api(`friends/block/${peer.userId}`,{method:'DELETE'});
    await until(()=>reader.getSnapshot().syncError===null,'unblock resumes live sync');
    await peer.api(`${path}/messages`,{method:'DELETE'}); await reader.sync();
    await until(()=>reader.getSnapshot().items.length===0,'clear-chat rebases cursor without resurrecting messages');
    await models.ConversationMember.destroy({where:{conversation_id:group,user_id:peer.userId}});
    await assert.rejects(service.newer(group,null),{status:404});
    const expiryClient=await client('Expiry',true), expiry=runtime(expiryClient);expiry.start();
    await until(()=>expiry.getSnapshot().status==='connected','short-token initial connection');
    await until(()=>expiryClient.refreshes===1 && expiry.getSnapshot().status==='connected','token expiry disconnect, refresh and reconnect');
    await expiryClient.session.logout();await until(()=>sockets.at(-1).disconnected,'logout closes socket');
    const inactive=serverRequire('jsonwebtoken').sign({accountId:outsider.accountId,userId:outsider.userId},process.env.JWT_ACCESS_SECRET,{expiresIn:30});
    await models.Account.update({is_active:false},{where:{account_id:outsider.accountId}});
    const denied=io('http://127.0.0.1:5173',{autoConnect:false,reconnection:false,transports:['websocket'],auth:{token:inactive}});sockets.push(denied);
    const deniedCode=new Promise((resolve,reject)=>{denied.once('connect_error',error=>resolve(error.data?.code));denied.once('connect',()=>reject(Error('inactive account connected')));});denied.connect();
    assert.equal(await deniedCode,'AUTH_INVALID');
    await models.Account.update({is_active:true},{where:{account_id:outsider.accountId}});
    console.log('PASS: real WebSocket proxy, scoped DIRECT/GROUP invalidations, 75 tied messages catch-up, dedup/REST races, same-user reads/no loops, block/history policy, clear cursor, membership, expiry-refresh-reconnect, logout, inactive account.');

  } finally {
    try {
      for(const value of runtimes)value.dispose(); for(const socket of sockets)socket.disconnect(); for(const reader of readers)reader.dispose();
      for (const session of sessions) await session.logout();
      await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
      await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
      for (const row of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: row.userId } }), 0);
      }
      console.log('CLEANUP: removed only message-realtime fixtures.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
