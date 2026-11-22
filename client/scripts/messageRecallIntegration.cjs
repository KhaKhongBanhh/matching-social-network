const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const marker = `recall-${randomUUID()}`, fixtures = [], sessions = [], convIds = [];
  const password = `Direct-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `direct-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `${marker} ${label}` }, { transaction });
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
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { createThreadReader } = await import('../src/features/messages/threadReader.js');
  const { createRecallDraft, createRecallManager } = await import('../src/features/messages/messageRecall.js');
  const { io } = await import('socket.io-client');
  const recallService = serverRequire('./modules/conversation/services/messageRecall.service');
  const live = [], sockets = [];
  const until = async check => { const end=Date.now()+8000; while(!check()){if(Date.now()>end)throw new Error('Recall timeout');await new Promise(done=>setTimeout(done,25));} };
  try {
    const viewer=await client('A'), peer=await client('B'), third=await client('C'), outsider=await client('D');
    const actor=who=>createMessageService(who.session), own=actor(viewer), other=actor(peer);
    const make=async(type='DIRECT',members=[viewer,peer])=>{
      const row=await models.Conversation.create({type,name:type==='GROUP'?marker:null,created_by:viewer.userId});convIds.push(row.conversation_id);
      await models.ConversationMember.bulkCreate(members.map(member=>({conversation_id:row.conversation_id,user_id:member.userId,role:member===viewer?'ADMIN':'MEMBER'})));return row.conversation_id;
    };
    const id=await make(), group=await make('GROUP',[viewer,peer,third]), foreign=await make('DIRECT',[viewer,third]);
    const send=(thread,content='Private recall content',files=[])=>own.send(thread,viewer.userId,{key:randomUUID(),content,files});
    const message=await send(id), original=(await models.Conversation.findByPk(id)).updatedAt.toISOString();
    const reader=createThreadReader(other,id);await reader.start();await reader.sync();
    let events=[];
    for(const who of [viewer,peer]){
      const runtime=createMessageRealtime(who.session,options=>{const socket=io('http://127.0.0.1:5173',{...options,transports:['websocket']});sockets.push(socket);return socket});
      live.push(runtime);runtime.listen(event=>events.push(event));runtime.start();
    }
    await until(()=>live.every(value=>value.getSnapshot().status==='connected'));events=[];
    await assert.rejects(other.recall(id,message.message_id),error=>error.status===403);
    await assert.rejects(actor(outsider).recall(id,message.message_id),error=>error.status===404);
    await assert.rejects(own.recall(foreign,message.message_id),error=>error.status===404);
    await assert.rejects(other.recalled(id,[message.message_id,'missing']),error=>error.status===404);
    await assert.rejects(other.recalled(id,Array(51).fill(message.message_id)),error=>error.status===400);
    assert.equal((await peer.api('conversations')).data.find(row=>row.conversation_id===id).unread_count,1);
    const results=await Promise.all(Array.from({length:8},()=>own.recall(id,message.message_id)));assert.ok(results.every(result=>result.is_deleted));
    await until(()=>events.filter(event=>event.kind==='recall'&&event.conversation_id===id).length===2);
    assert.equal(events.filter(event=>event.kind==='recall').length,2,'one hint to each user despite eight POSTs');
    await reader.sync();assert.equal(reader.getSnapshot().items[0].content,null);assert.deepEqual(reader.getSnapshot().items[0].attachments,[]);reader.dispose();
    const inbox=(await peer.api('conversations')).data.find(row=>row.conversation_id===id);
    assert.equal(inbox.last_message.content,null);assert.equal(inbox.last_message.is_deleted,true);assert.equal(inbox.unread_count,0);
    assert.equal((await models.Conversation.findByPk(id)).updatedAt.toISOString(),original);
    const notifications=await models.Notification.findAll({where:{'data.message_id':message.message_id}});
    assert.ok(notifications.length);assert.ok(notifications.every(row=>row.body==='Tin nhắn đã được thu hồi'));
    assert.equal((await own.lookup(id,viewer.userId,{key:message.client_message_id,content:message.content,files:[]})).content,null);
    const replay=await own.send(id,viewer.userId,{key:message.client_message_id,content:message.content,files:[]});assert.equal(replay.message_id,message.message_id);assert.equal(replay.is_deleted,true);
    const png=require('node:fs').readFileSync(require('node:path').join(__dirname,'../tests/fixtures/feed-sample.png'));
    const pdf=Buffer.from('%PDF-1.4\n1 0 obj<</Type /Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
    for(const thread of [id,group])for(const file of [new File([png],'recall.png',{type:'image/png'}),new File([pdf],'recall.pdf',{type:'application/pdf'})]){
      const media=await send(thread,'Media recall',[file]), attachment=media.attachments[0];assert.ok(await other.attachment(thread,attachment.attachment_id));
      await own.recall(thread,media.message_id);await assert.rejects(other.attachment(thread,attachment.attachment_id),error=>error.status===404);
      assert.deepEqual(await other.recalled(thread,[media.message_id]),[media.message_id]);
      const row=(await other.history(thread)).items.find(item=>item.message_id===media.message_id);assert.equal(row.content,null);assert.deepEqual(row.attachments,[]);
      assert.ok(!(await peer.api('conversations/'+thread+'/media')).data.some(item=>item.attachment_id===attachment.attachment_id));
    }
    const rollback=await send(group,'Atomic recall'), update=models.Notification.update;
    models.Notification.update=async()=>{throw new Error('forced rollback')};
    try{await assert.rejects(recallService.recall(group,viewer.userId,rollback.message_id),/forced rollback/)}finally{models.Notification.update=update}
    assert.equal((await models.Message.findByPk(rollback.message_id)).is_deleted,false);
    const lostService={...own,recall:async(...args)=>{await own.recall(...args);throw new Error('lost committed response')}};
    const draft=createRecallDraft(), manager=createRecallManager(lostService,group,rollback.message_id,draft);
    assert.equal(await manager.recall(),false);assert.equal(draft.getSnapshot().pending,true);assert.equal(await manager.check(),true);manager.dispose();
    const system=await models.Message.create({conversation_id:group,sender_id:viewer.userId,type:'SYSTEM',content:'system'});
    await assert.rejects(own.recall(group,system.message_id),error=>error.status===400);
    const blocked=await send(id,'Block policy');
    for(const [blocker,target] of [[viewer,peer],[peer,viewer]]){
      await blocker.api('friends/block',{method:'POST',body:{blocked_id:target.userId}});
      await assert.rejects(own.recall(id,blocked.message_id),error=>error.status===403);
      assert.deepEqual(await other.recalled(id,[message.message_id]),[message.message_id]);
      await blocker.api('friends/block/'+target.userId,{method:'DELETE'});
    }
    await models.Account.update({is_active:false},{where:{account_id:viewer.accountId}});
    await assert.rejects(recallService.recall(id,viewer.userId,blocked.message_id),error=>error.statusCode===404);
    await models.Account.update({is_active:true},{where:{account_id:viewer.accountId}});
    const notify=serverRequire('./modules/notification/services/notification.service'), originalNotify=notify.notify;
    let entered, release;const reached=new Promise(done=>{entered=done}), held=new Promise(done=>{release=done});let late;
    notify.notify=async(...args)=>{entered();await held;return originalNotify.apply(notify,args)};
    try{
      const sendWork=serverRequire('./modules/conversation/services/textMessage.service').send(id,viewer.userId,{content:'Delayed notification',client_message_id:randomUUID()});
      await reached;
      const pendingRow=await models.Message.findOne({where:{conversation_id:id,content:'Delayed notification'}});
      const recallWork=own.recall(id,pendingRow.message_id);release();late=await sendWork;await recallWork;
    }finally{release();notify.notify=originalNotify}
    const lateRows=await models.Notification.findAll({where:{'data.message_id':late.data.message_id}});
    assert.ok(lateRows.length);assert.ok(lateRows.every(row=>row.body==='Tin nhắn đã được thu hồi'));
    const beforeClear=await send(foreign,'Before clear');
    await models.ConversationMember.update({cleared_at:new Date(Date.now()+1000)},{where:{conversation_id:foreign,user_id:viewer.userId}});
    await assert.rejects(own.recall(foreign,beforeClear.message_id),error=>error.status===404);
    await models.ConversationMember.destroy({where:{conversation_id:group,user_id:viewer.userId}});
    await assert.rejects(own.recall(group,rollback.message_id),error=>error.status===404);await assert.rejects(own.recalled(group,[rollback.message_id]),error=>error.status===404);
    console.log('PASS: scoped DIRECT/GROUP TEXT/PNG/PDF recall, concurrent dedup/hints, old-loaded reconciliation, preview/unread, download denial, send lookup/replay, rollback/lost-response, delayed notification, block/inactive/left/cleared/foreign/SYSTEM denial');
  } finally {
    live.forEach(runtime=>runtime.dispose());sockets.forEach(socket=>socket.disconnect());
    for(const session of sessions)await session.logout().catch(()=>{});
    const files=await models.MessageAttachment.findAll({include:[{model:models.Message,as:'message',where:{conversation_id:{[Op.in]:convIds}}}]});
    for(const file of files)await serverRequire('./modules/conversation/helpers/privateAttachments').remove(file.url);
    await models.Notification.destroy({where:{recipient_id:{[Op.in]:fixtures.map(row=>row.userId)}}});
    await models.Conversation.destroy({where:{conversation_id:{[Op.in]:convIds}}});
    await models.Account.destroy({where:{account_id:{[Op.in]:fixtures.map(row=>row.accountId)}}});
    await sequelize.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
