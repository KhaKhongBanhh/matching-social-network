const test=require('node:test')
const assert=require('node:assert/strict')
const {rankCandidates}=require('../modules/dating/helpers/matchingRanker')
const demo=[62,64,61].map((score,i)=>({score,name:'Candidate '+i}))
const viewer={dating_goal:'long_term',interest_tags:['reading']}
const candidates=Array.from({length:75},(_,i)=>({...viewer,user_id:String(i),dating_profile_id:String(i),reciprocal_fit:i%3===0,interest_tags:i%2?[]:['reading']}))
test('replay observed VPS sample in descending order',()=>{
 const compatibility=new Map(demo.map((x,i)=>[String(i),x.score]))
 const rows=rankCandidates(viewer,candidates.slice(0,3),{limit:3,seed:'demo',compatibility}).selected
 assert.deepEqual(rows.map(r=>compatibility.get(r.candidate.user_id)),[64,62,61])
})
test('full pool before truncation, ties, behavior and no random tail',()=>{
 const compatibility=new Map(candidates.map((c,i)=>[c.user_id,(i*17)%51+30]))
 compatibility.set('74',99)
 for(let i=0;i<100;i++){
   const limit=1+i%30
   const {selected}=rankCandidates(viewer,candidates,{limit,seed:String(i),compatibility,behavioralScorer:i%2?()=>({behaviorBonus:0.75}):undefined})
   assert.deepEqual(selected.map(x=>compatibility.get(x.candidate.user_id)),[...compatibility.values()].sort((a,b)=>b-a).slice(0,limit))
   assert.ok(selected.every(x=>x.selection.kind==='ranked'))
 }
})
test('batch score chunks, malformed score and offline fallback',async t=>{
 const reg=require.resolve('../utils/modelRegistry')
 require.cache[reg]={exports:{models:{}}}
 const A=require('../modules/ai_data/services/aiGraphRag.service')
 const ids=candidates.map(c=>c.user_id)
 A.loadContexts=async()=>ids.map(candidate_id=>({candidate_id,viewer_id:'viewer'}))
 const http=require('http')
 const sizes=[]
 let bad=false
 const server=http.createServer(async(req,res)=>{
   let str=''
   for await(const b of req)str+=b
   assert.equal(req.url,'/rag/discovery-scores')
   const {pairs}=JSON.parse(str)
   sizes.push(pairs.length)
   res.end(JSON.stringify(Object.fromEntries(pairs.map(p=>[p.candidate_id,bad?null:Number(p.candidate_id)]))))
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 process.env.AI_SERVICE_URL='http://127.0.0.1:'+server.address().port
 assert.equal((await A.discoveryScores('viewer',ids)).get('74'),74)
 assert.deepEqual(sizes,[32,32,11])
 bad=true
 assert.deepEqual([...new Set((await A.discoveryScores('viewer',ids)).values())],[68])
 await new Promise(resolve=>server.close(resolve))
 assert.equal((await A.discoveryScores('viewer',ids)).size,75)
 A.loadPairMetadata=async()=>({candidate_id:'1'})
 A.rememberSlate('viewer',[{user:{user_id:'1'}}],new Map([['1',64]]))
 assert.equal((await A.getPairInsight('viewer','1')).scores.hybrid_score,64)
 assert.equal((await A.getPairInsight('other','1')).scores.hybrid_score,68)
})
test('service sorts before limiting, rechecks eligibility and preserves valid event attribution',async()=>{
 process.env.JWT_ACCESS_SECRET='fixture-'+require('crypto').randomUUID()
 const base='../modules/'
 const stub=(p,exports)=>{const key=require.resolve(p);require.cache[key]={exports,loaded:true,filename:key}}
 const rows=demo.map((r,i)=>({...candidates[i],user:{user_id:String(i),full_name:r.name,date_of_birth:'1998-04-10'}}))
 let requested=[]
 const models={DatingMedia:{findAll:async()=>[]},DatingProfile:{findAll:async opts=>{
  if(opts.raw)return rows
  requested=opts.where.dating_profile_id[require('sequelize').Op.in]
  return rows.filter(r=>requested.includes(r.dating_profile_id))
 }}}
 stub('../utils/modelRegistry',{models})
 stub(base+'friend/helpers/friend.helper',{getFriendIds:async()=>[]})
 const helper=base+'dating/helpers/dating.helper'
 stub(helper,{...require(helper),requireActiveProfile:async()=>({...viewer,user:{date_of_birth:'1996-01-01',gender:'MALE'}})})
 stub(base+'ai_data/services/aiGraphRag.service',{rememberSlate(){},discoveryScores:async()=>new Map(demo.map((x,i)=>[String(i),x.score]))})
 const M=require(base+'dating/services/match.service')
 const result=await M.hybridSuggestions('viewer',2)
 assert.deepEqual(requested,['1','0'])
 assert.deepEqual(result.items.map(x=>x.user.full_name),[demo[1].name,demo[0].name])
 const {servedEvents}=require(base+'dating/services/behavioralTracking.service')
 const {validateEvent}=require(base+'ai_data/services/behavioralEventValidation')
 const events=servedEvents('viewer',result.items,{...result,surface:'DISCOVER',taxonomyVersion:1})
 for(const e of events)validateEvent(e)
 assert.deepEqual(events.map(e=>e.subject_id),['1','0'])
})
