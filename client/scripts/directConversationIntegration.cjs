const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const { createDirectConversationService } = await import('../src/features/messages/directConversationService.js');
  const { createDirectConversationOpener } = await import('../src/features/messages/directConversationOpener.js');
  const ConversationService = serverRequire('./modules/conversation/services/conversation.service');
  const { io } = await import('socket.io-client');
  const marker = `direct-${randomUUID()}`, fixtures = [], sessions = [], convIds = [], connections = [];
  const password = `Direct-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `direct-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `${marker} ${label}`, date_of_birth: '1995-01-15' }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const api = (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options });
    return { session, api, userId, accountId };
  }
  try {
    const viewer = await client('A'), peer = await client('B'), outsider = await client('C');
    const create = (actor, target, extra={}) => actor.api('conversations', { method:'POST', body:{type:'DIRECT',participant_id:target,...extra} });
    async function seed(type, users, createdAt) {
      const conv=await models.Conversation.create({type,created_by:viewer.userId, ...(createdAt?{createdAt}: {})});convIds.push(conv.conversation_id);
      await models.ConversationMember.bulkCreate(users.map(user=>({conversation_id:conv.conversation_id,user_id:user.userId})));
      return conv.conversation_id;
    }
    const group=await seed('GROUP',[viewer,peer,outsider]);
    const malformed=await seed('DIRECT',[viewer,peer,outsider],new Date('2026-01-01T00:00:00Z'));
    assert.equal((await fetch(baseUrl+'/v1/conversations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'DIRECT',participant_id:peer.userId})})).status,401);
    await assert.rejects(create(viewer,viewer.userId),{status:400});
    await assert.rejects(create(viewer,randomUUID()),{status:404});
    await assert.rejects(viewer.api('conversations',{method:'POST',body:{type:'DIRECT'}}),{status:400});
    await models.Account.update({is_active:false},{where:{account_id:outsider.accountId}});
    await assert.rejects(create(viewer,outsider.userId),{status:404});
    await assert.rejects(create(outsider,viewer.userId),{status:404});
    await models.Account.update({is_active:true},{where:{account_id:outsider.accountId}});
    const events=[];
    const connection=peer.session.openRealtime(options=>io('http://127.0.0.1:5173',{...options,autoConnect:false,transports:['websocket']}));connections.push(connection);
    connection.socket.on('conversation_changed',event=>events.push(event));
    const connected=new Promise((resolve,reject)=>{connection.socket.once('connect',resolve);connection.socket.once('connect_error',reject);});connection.socket.connect();await connected;
    // Both directions of the pair compete, including clients supplying ignored identity fields.
    const results=await Promise.all(Array.from({length:24},(_,i)=>create(i%2?peer:viewer,i%2?viewer.userId:peer.userId,{created_by:outsider.userId,participant_ids:[outsider.userId]})));
    const ids=new Set(results.map(row=>row.data.conversation_id));assert.equal(ids.size,1);
    const id=results[0].data.conversation_id;convIds.push(id);
    assert.ok(![group,malformed].includes(id));
    for(const row of results){assert.equal(row.data.type,'DIRECT');assert.deepEqual(row.data.members.map(m=>m.user_id).sort(),[viewer.userId,peer.userId].sort());
      for(const member of row.data.members)assert.deepEqual(Object.keys(member).sort(),['avatar_url','full_name','role','user_id']);}
    const members=await models.ConversationMember.findAll({where:{conversation_id:id},raw:true});assert.equal(members.length,2);
    assert.equal(await models.Message.count({where:{conversation_id:id}}),0,'opening must not send a message');
    const start=Date.now();while(!events.some(event=>event.conversation_id===id)){if(Date.now()-start>3000)throw Error('Missing new-conversation invalidation');await new Promise(done=>setTimeout(done,20));}
    assert.equal(events.filter(event=>event.conversation_id===id).length,1);
    const service=createMessageService(viewer.session), peerService=createMessageService(peer.session);
    const message=await service.send(id,viewer.userId,{key:randomUUID(),content:'Conversation created from UI contract'});
    const before=(await models.Conversation.findByPk(id)).updatedAt.toISOString();
    const cleared=new Date('2025-01-01T00:00:00Z');
    await models.ConversationMember.update({cleared_at:cleared},{where:{conversation_id:id,user_id:peer.userId}});
    const unread=async()=>(await peerService.inbox()).items.find(row=>row.conversation_id===id).unread_count;
    assert.equal(await unread(),1);
    assert.equal((await create(peer,viewer.userId)).data.conversation_id,id);
    assert.equal((await models.Conversation.findByPk(id)).updatedAt.toISOString(),before);
    assert.equal((await models.ConversationMember.findOne({where:{conversation_id:id,user_id:peer.userId}})).cleared_at.toISOString(),cleared.toISOString());
    assert.equal(await unread(),1);
    assert.equal(await models.Message.count({where:{conversation_id:id}}),1);
    assert.equal(await models.Notification.count({where:{recipient_id:peer.userId,'data.message_id':message.message_id}}),1);
    // A response can be lost after commit. A manual frontend retry must find that same conversation.
    const real=createDirectConversationService(viewer.session);let calls=0;
    const opener=createDirectConversationOpener({open:async(...args)=>{const path=await real.open(...args);if(!calls++)throw Error('discarded response');return path;}},viewer.userId,peer.userId);
    assert.equal(await opener.open(),null);assert.equal(calls,1);assert.equal(await opener.open(),'/messages/'+id);opener.dispose();
    for(const [blocker,blocked] of [[viewer,peer],[peer,viewer]]){
      await blocker.api('friends/block',{method:'POST',body:{blocked_id:blocked.userId}});
      await assert.rejects(create(viewer,peer.userId),{status:403});await assert.rejects(create(peer,viewer.userId),{status:403});
      await blocker.api('friends/block/'+blocked.userId,{method:'DELETE'});
    }
    // A block that already holds the shared pair lock must be observed before a queued create.
    let locked, release;
    const ready=new Promise(done=>{locked=done;}), barrier=new Promise(done=>{release=done;});
    const {withUserPair}=serverRequire('./modules/friend/helpers/friend.helper');
    const block=withUserPair(viewer.userId,outsider.userId,async transaction=>{
      await models.UserBlock.create({blocker_id:outsider.userId,blocked_id:viewer.userId},{transaction});locked();await barrier;
    },true);
    await ready;
    const queued=create(viewer,outsider.userId); const rejected=assert.rejects(queued,{status:403});
    try { await new Promise(done=>setTimeout(done,40)); } finally { release(); }
    await block; await rejected;
    await outsider.api('friends/block/'+viewer.userId,{method:'DELETE'});
    // Force a failure after the conversation row is inserted: no orphan or membership may survive.
    const beforeRollback=await models.Conversation.count({where:{created_by:viewer.userId}});
    models.ConversationMember.addHook('beforeBulkCreate','direct-create-rollback',rows=>{if(rows.some(row=>row.user_id===outsider.userId))throw Error('forced membership failure');});
    try{await assert.rejects(ConversationService.createDirect(viewer.userId,outsider.userId),/forced membership/);}
    finally{models.ConversationMember.removeHook('beforeBulkCreate','direct-create-rollback');}
    assert.equal(await models.Conversation.count({where:{created_by:viewer.userId}}),beforeRollback);
    // Existing duplicates are preserved; opening consistently selects the oldest valid exact pair.
    const legacy=await seed('DIRECT',[viewer,peer],new Date('2026-01-02T00:00:00Z'));
    assert.equal((await create(viewer,peer.userId)).data.conversation_id,legacy);
    assert.equal((await create(peer,viewer.userId)).data.conversation_id,legacy);
    assert.equal(await models.Conversation.count({where:{conversation_id:{[Op.in]:[id,legacy,malformed]}}}),3);
    assert.equal(await models.Message.count({where:{conversation_id:id}}),1);
    // Dating is another production writer of DIRECT conversations. It must use
    // the same canonical selector and pair lock as the new message action.
    await models.DatingProfile.bulkCreate([viewer,peer,outsider].map(user=>({user_id:user.userId,is_active:true})));
    const swipe=(actor,target)=>actor.api('dating/swipe',{method:'POST',body:{swiped_id:target.userId,direction:'RIGHT'}});
    assert.equal((await swipe(viewer,peer)).data.is_match,false);
    const [matchExisting,reopened]=await Promise.all([swipe(peer,viewer),create(viewer,peer.userId)]);
    assert.equal(matchExisting.data.match.conversation_id,legacy);assert.equal(reopened.data.conversation_id,legacy);
    assert.equal((await swipe(viewer,outsider)).data.is_match,false);
    const [matchNew,fromA,fromC]=await Promise.all([swipe(outsider,viewer),create(viewer,outsider.userId),create(outsider,viewer.userId)]);
    const shared=matchNew.data.match.conversation_id;
    assert.equal(fromA.data.conversation_id,shared);assert.equal(fromC.data.conversation_id,shared);
    assert.equal(await models.Message.count({where:{conversation_id:shared,type:'SYSTEM'}}),1);
    assert.equal((await create(viewer,outsider.userId)).data.conversation_id,shared);
    assert.equal((await swipe(peer,outsider)).data.is_match,false);
    const beforeDatingRollback=await models.Conversation.count({where:{created_by:{[Op.in]:fixtures.map(row=>row.userId)}}});
    models.Message.addHook('beforeCreate','direct-dating-rollback',message=>{if(message.type==='SYSTEM')throw Error('forced dating message failure');});
    try{await assert.rejects(serverRequire('./modules/dating/services/swipe.service').swipe(outsider.userId,peer.userId,'RIGHT'),/forced dating/);}
    finally{models.Message.removeHook('beforeCreate','direct-dating-rollback');}
    assert.equal(await models.Conversation.count({where:{created_by:{[Op.in]:fixtures.map(row=>row.userId)}}}),beforeDatingRollback);
    assert.equal(await models.SwipeInteraction.count({where:{swiper_id:outsider.userId,swiped_id:peer.userId}}),0);
    const [one,two]=[peer.userId,outsider.userId].sort();
    assert.equal(await models.DatingMatch.count({where:{user_id_1:one,user_id_2:two}}),0);
    console.log('PASS: exact DIRECT pair, active/self/block, 24 concurrent reciprocal creates => one chat, basic DTO, no auto-message/read/reorder, one realtime hint, lost-response retry, rollback, legacy duplicates preserved.');
    console.log('PASS: dating match reuses canonical legacy chat; simultaneous match/open produces one DIRECT; failed match rolls back swipe/match/chat/system message.');

  } finally {
    try {
      for (const connection of connections) connection.close();
      for (const session of sessions) await session.logout();
      await models.Conversation.destroy({ where: { created_by: { [Op.in]: fixtures.map(row=>row.userId) } } });
      const userIds=fixtures.map(row=>row.userId);
      await models.Notification.destroy({ where: { recipient_id: { [Op.in]: userIds } } });
      await models.DatingMatch.destroy({where:{user_id_1:{[Op.in]:userIds},user_id_2:{[Op.in]:userIds}}});
      await models.SwipeInteraction.destroy({where:{swiper_id:{[Op.in]:userIds},swiped_id:{[Op.in]:userIds}}});
      await models.DatingProfile.destroy({where:{user_id:{[Op.in]:userIds}}});
      for (const row of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: row.userId } }), 0);
      }
      console.log('CLEANUP: removed only direct-conversation fixtures.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
