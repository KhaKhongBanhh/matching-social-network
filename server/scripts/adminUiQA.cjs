// Dedicated disposable PostgreSQL cluster only. No external services or real accounts.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { Client } = require('pg');
const { Sequelize } = require('sequelize');
const port = Number(process.argv[2]);
assert(Number.isInteger(port) && port > 1024 && port < 65536);
const db = 'dashboard_qa_' + randomUUID().replaceAll('-', '');
Object.assign(process.env, {
  DB_HOST: '127.0.0.1', DB_PORT: String(port), DB_NAME: db, ACCOUNT_DB_USER: 'admin_test',
  UPLOAD_ROOT: require('node:path').join(require('node:os').tmpdir(), db),
  ACCOUNT_DB_PASS: '', SERVER_HOST: '127.0.0.1', PORT: '0', NODE_ENV: 'test',
  JWT_ACCESS_SECRET: randomUUID(), JWT_REFRESH_SECRET: randomUUID(),
  JWT_ACCESS_EXPIRES_IN: '5m', JWT_REFRESH_EXPIRES_IN: '1h',
});
const sections = ['users', 'content', 'dating', 'messages', 'reports', 'ai'];
const paths = ['/me', '/dashboard', ...sections.map(s => '/dashboard/' + s)];
const range = '?from=2024-02-28&to=2024-03-01';

async function run() {
  const pg = new Client({ host: '127.0.0.1', port, user: 'admin_test', database: 'postgres' });
  await pg.connect();
  try { await pg.query('CREATE DATABASE ' + db); } finally { await pg.end(); }
  const { sequelize, models: m } = require('../utils/modelRegistry');
  require.cache[require.resolve('../config/redis')] = { exports: { cache: { get: async () => null, set: async () => {}, del: async () => {} }, redisClient: {} } };
  let server, browser, page;
  try {
    for (const file of require('node:fs').readdirSync('database/migrations').filter(f => f.endsWith('.js')).sort()) {
      await require('../database/migrations/' + file).up(sequelize.getQueryInterface(), Sequelize);
    }
    const password = 'Aa1!' + randomUUID();
    const password_hash = await require('bcryptjs').hash(password, 4);
    const account = (username, role, createdAt) => m.Account.create({ username, email: username + '@example.invalid',
      password_hash, role, is_email_verified: true, createdAt });
    const { createAdmin } = require('../modules/admin/createAdmin')
    const input = {username:'minhanh', email:'minhanh@example.invalid', password, preset:'full'}
    const {account:admin, profile} = await createAdmin(input)
    await assert.rejects(createAdmin({...input, username:'duplicate'}),{name:'SequelizeUniqueConstraintError'})
    await assert.rejects(createAdmin({...input,preset:'invalid'}))
    await assert.rejects(createAdmin({...input,username:'short',email:'short@example.invalid',password:'short'}))
    await assert.rejects(require('../modules/account/services/auth.service').changePassword({
      current_password:password,new_password:'Small123'},admin.account_id),{statusCode:400})
    assert.equal(await m.User.count({where:{account_id:admin.account_id}}),0)
    const {account:reviewer} = await createAdmin({...input, username:'reviewer',email:'reviewer@example.invalid',preset:'review'})
    const acc = await account('haianh','USER')
    const reporter = await account('thanhmai','USER')
    const person = async (a, full_name) => (await m.User.create({account_id:a.account_id, full_name, date_of_birth:'1998-01-12'})).user_id
    const uid = await person(acc,'Trần Hải Anh')
    const peer = await person(reporter,'Nguyễn Thanh Mai')
    const dating = await m.DatingProfile.create({user_id:uid,bio:'Thích đọc sách và đi bộ.'})
    const chat = await m.Conversation.create({created_by:uid})
    for (const [i,n] of [89,12,20,16,31,22,27,34].entries()) {
      const createdAt = new Date(Date.now()-(7-i)*86400000)
      const rows = await m.Account.bulkCreate(Array.from({length:n},(_,k)=>({createdAt, username:'gan'+i+'demo'+k,email:'demo'+i+'_'+k+'@example.invalid',password_hash,role:'USER',is_email_verified:true})))
      const people = await m.User.bulkCreate(rows.map(r=>({account_id:r.account_id,full_name:'Thành viên '+r.username})))
      await m.DatingMatch.bulkCreate(people.slice(0, Math.floor(n/3)).map(r=>({user_id_1:uid,user_id_2:r.user_id,matched_at:createdAt})))
      await m.Post.bulkCreate(people.map(r=>({user_id:r.user_id,visibility:'PUBLIC',content:'Gợi ý một quán cà phê yên tĩnh cuối tuần này?',createdAt})))
      await m.Message.bulkCreate(Array.from({length:n*6},()=>({sender_id:uid,conversation_id:chat.conversation_id,type:'TEXT',content:'Chào bạn',createdAt})))
    }
    const post = async content => (await m.Post.create({user_id:uid,content,visibility:'PUBLIC'})).post_id
    const another = await post('Đi dạo cuối tuần')
    const id = await post('Việc làm tại nhà, thu nhập cao. Nhắn tin để nộp phí giữ chỗ ngay hôm nay.')
    const comment = await m.Comment.create({post_id:id,user_id:uid,content:'Liên hệ mình để nhận ưu đãi.'})
    const [cats] = await sequelize.query('SELECT * FROM ai_data.report_categories')
    let offset=0
    for (const [content_type,content_id,name,description] of [
      ['POST',id,'Lừa đảo','Yêu cầu chuyển tiền trước khi nhận việc.'],
      ['USER',uid,'Giả mạo','Tài khoản sử dụng hình ảnh của người khác.'],
      ['COMMENT',comment.comment_id,'Spam hoặc quảng cáo','Lặp lại lời mời mua hàng dưới nhiều bài viết.'],
      ['DATING_PROFILE',dating.dating_profile_id,'Quấy rối','Liên tục gửi lời mời dù đã bị từ chối.'],
      ['POST',await post('Chia sẻ bài viết'),'Khác','Đăng lại bài mà chưa xin phép.']
    ]) await m.UserReport.create({reporter_id:peer,reported_id:uid,content_type,content_id,category_id:cats.find(c=>c.name===name).category_id,description,status:'PENDING',createdAt:new Date(Date.now()-(offset+=2340000))})
    await m.AppealRequest.create({user_id:peer,reason:'Xin kiểm tra lại bài viết của tôi.'})
    let code
    require('../utils/emailService').sendEmail=async (to,title,html,body)=>{code=body.match(/\d{6}/)[0]}
    server = require('../index').server
    await once(server,'listening')
    const origin = 'http://127.0.0.1:'+server.address().port
    const request = (path,body,token)=>fetch(origin+'/api/v1/'+path, {
      method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token && {Authorization:'Bearer '+token})},
      body:body?JSON.stringify(body):undefined,
    })
    const creds = a=>({email:a.email,password,role:'ADMIN'})
    for(const [path,a] of [['auth/login',admin],['auth/admin/login',acc]]){
      const r=await request(path,creds(a))
      assert.equal(r.status,401)
      assert.equal(r.headers.get('set-cookie'),null)
    }
    const r=await request('auth/admin/login',creds(reviewer))
    assert.equal(r.status,200)
    const {data}=await r.json()
    assert.equal(data.user,null)
    for(const [path,status] of Object.entries({'admin/me':200,'admin/dashboard':403,'admin/reports':200,'dating/profile':403,'friends':403,'search/history':403,'posts/feed':403,'conversations':403})){
      assert.equal((await request(path,null,data.access_token)).status,status,path)
    }
    console.log('ADMIN_ISOLATION_OK')
    const {chromium}=require(process.env.PLAYWRIGHT_PATH||'../../../google-browser-qa/node_modules/playwright-core')
    browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
    const errors=[]
    const desktop={width:1440,height:980}
    async function visit() {
      const p=await browser.newPage({viewport:desktop,timezoneId:'Asia/Ho_Chi_Minh',locale:'vi-VN'})
      p.setDefaultTimeout(15000)
      p.setDefaultNavigationTimeout(30000)
      p.on('pageerror',e=>{console.error('UI_JS',e.message); errors.push(e.message)})
      p.on('response',r=>{
        const path=new URL(r.url()).pathname
        if(r.status()>=400 && path.startsWith('/api/') && !(r.status()===401 && path.endsWith('/auth/refresh-token')) && !(r.status()===404 && path.endsWith('/dating/matches'))) errors.push(path+' '+r.status())
      })
      await p.route('**/*',route=>{
        const u=new URL(route.request().url())
        if(u.origin!==origin)return route.abort()
        if(/^\/(api|socket.io|uploads)\//.test(u.pathname))return route.continue()
        const file='../client/dist'+u.pathname
        return route.fulfill({path:require('node:fs').statSync(file,{throwIfNoEntry:false})?.isFile()?file:'../client/dist/index.html'})
      })
      return p
    }
    const login = async a=>{
      page=await visit()
      const path=a.role==='ADMIN'?'/admin/login':'/login'
      await page.goto(origin+(a.role==='ADMIN'?'/admin':path))
      await page.waitForURL(url=>url.pathname===path)
      if(a.role==='ADMIN'){
        await page.waitForSelector('.admin-login')
        assert.equal(await page.locator('a[href="/register"],a[href="/forgot-password"]').count(),0)
        await shot('login-desktop')
        await page.setViewportSize({width:375,height:812})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await shot('login-mobile')
        await page.setViewportSize(desktop)
      }
      await page.fill('[name=email]',a.email)
      await page.fill('[name=password]',password)
      await page.click('.login-submit')
      await page.waitForURL(url=>url.pathname!==path)
    }
    const shot=async (name,fullPage=true)=>{
      await page.mouse.move(1,1)
      await page.waitForTimeout(220)
      console.log('UI_SHOT',name,await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]))
      await page.screenshot({path:'../admin-'+name+'.png',fullPage})
    }
    const click=name=>page.getByRole('button',{name,exact:true}).first().click()
    const first=()=>page.locator('tbody button').first().click()
    const nav=key=>page.locator('.gan-admin-rail a[href="/admin/'+key+'"]').click()
    await login(admin)
    await page.addStyleTag({content:'.ad-rail,.ad-main { display:none !important }'})
    await page.waitForSelector('.gan-admin-rail', {state:'visible'})
    await page.waitForSelector('.gan-admin-main', {state:'visible'})
    assert.equal(await page.locator('.gan-admin-rail nav a').count(),8)
    console.log('ADMIN_VISIBLE_OK')
    await page.waitForSelector('.gan-admin-table')
    await page.waitForSelector('.gan-admin-chart')
    await shot('overview')
    await page.setViewportSize({width:375,height:812})
    await shot('mobile')
    await click('Mở điều hướng')
    await page.waitForSelector('dialog nav')
    await page.keyboard.press('Escape')
    for (const width of [320,375,768,820,1024,1280]){
      await page.setViewportSize({width,height:812})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
    }
    await page.setViewportSize(desktop)
    await first()
    await page.waitForSelector('.gan-admin-evidence strong')
    await click('Tiếp nhận')
    await click('Xử lý báo cáo')
    await page.selectOption('dialog select[name=action]','WARN')
    await page.fill('dialog textarea','Đề nghị kiểm tra lại tính chính xác của thông tin tuyển dụng.')
    await page.waitForSelector('.gan-admin-evidence strong')
    await page.locator('dialog textarea').blur()
    await shot('review',false)
    await click('Xác nhận')
    await page.waitForSelector('dialog',{state:'detached'})
    await page.waitForSelector('.gan-admin-success')
    console.log('UI_REPORT_OK')
    for(const key of ['users','posts','comments','dating-profiles','audit-logs','appeals']){
      await nav(key)
      await first()
      await page.waitForSelector('.case-fields',{state:'attached'})
      await page.keyboard.press('Escape')
      console.log('UI_DETAILS',key)
    }
    await nav('reports')
    await page.selectOption('select[name=status]','RESOLVED')
    await page.waitForSelector('tbody .s-RESOLVED')
    await click('Đặt lại')
    await page.waitForSelector('tbody .s-PENDING')
    const adminTab=page
    await login(acc)
    await page.goto(origin+'/safety?tab=appeals/actions')
    await click('Khiếu nại')
    await page.fill('dialog textarea','Mong quản trị viên xem xét lại thông tin.')
    await click('Gửi khiếu nại')
    await page.waitForSelector('.case-entry')
    await page.getByText('Mong quản trị viên xem xét lại thông tin.').waitFor()
    console.log('UI_APPEAL_OK')
    await page.goto(origin+'/admin')
    await page.waitForURL('**/feed')
    const userTab=page
    await login(reporter)
    await page.goto(origin+'/posts/'+another)
    await click('Báo cáo bài viết')
    await page.selectOption('dialog select',{label:'Khác'})
    await page.fill('dialog textarea','Nội dung cần xem xét.')
    await page.locator('dialog textarea').blur()
    await shot('report',false)
    await click('Gửi báo cáo')
    await page.getByText('Xem báo cáo',{exact:true}).click()
    await page.getByText('Nội dung cần xem xét.').waitFor()
    console.log('UI_SUBMISSION_OK')
    page=adminTab
    const decide=async name=>{
      await click(name)
      await page.fill('dialog textarea','Đã đối chiếu nội dung và xác nhận yêu cầu.')
      await click('Xác nhận')
      await page.waitForSelector('dialog',{state:'detached'})
      await page.waitForSelector('.gan-admin-success')
    }
    await nav('appeals')
    await page.fill('[name=q]','Mong quản trị viên')
    await click('Áp dụng')
    await page.locator('tbody tr').filter({hasText:'Mong quản trị viên'}).click()
    await decide('Chấp thuận')
    console.log('UI_APPROVE_OK')
    await nav('dating-profiles')
    await first()
    await decide('Đình chỉ hẹn hò')
    await first()
    await decide('Gỡ đình chỉ')
    await nav('comments')
    await first()
    await decide('Gỡ nội dung')
    await first()
    await decide('Khôi phục')
    console.log('UI_REVERSE_OK')
    // Stub discovery and GraphRAG only. User session, report and persistence are real.
    const target=await m.DatingProfile.create({user_id:peer,bio:'Thích đọc sách và đi bộ.'})
    page=userTab
    await page.route('**/api/v1/dating/suggestions*',route=>route.fulfill({json:{success:true,data:[{
      dating_profile_id:target.dating_profile_id,user_id:peer,user:{user_id:peer,full_name:'Nguyễn Thanh Mai'},
      bio:target.bio,media:[],age:28,interest_tags:[]
    }]}}))
    await page.route('**/api/v1/ai/rag/insight/'+peer,route=>route.fulfill({json:{success:true,data:{
      candidate_id:peer,scores:{hybrid_score:83,trust_score:90},summary:'Hai bạn cùng thích đọc sách.'
    }}}))
    await page.goto(origin+'/dating')
    await page.getByText('Hai bạn cùng thích đọc sách.').waitFor()
    await page.getByRole('button',{name:'Báo cáo hồ sơ hẹn hò'}).scrollIntoViewIfNeeded()
    await shot('dating-graph',false)
    await click('Báo cáo hồ sơ hẹn hò')
    await page.selectOption('dialog select',{label:'Khác'})
    await page.fill('dialog textarea','Kiểm tra báo cáo hồ sơ hẹn hò.')
    await click('Gửi báo cáo')
    await page.getByText('Xem báo cáo',{exact:true}).waitFor()
    assert.equal(await m.UserReport.count({where:{content_type:'DATING_PROFILE',content_id:target.dating_profile_id,
      reporter_id:uid,reported_id:peer,status:'PENDING'}}),1)
    console.log('UI_GRAPH_REPORT_OK')
    await page.close()
    page=adminTab
    await nav('users')
    await page.fill('[name=q]','haianh')
    await click('Áp dụng')
    await page.locator('tbody tr').filter({hasText:'@haianh'}).click()
    await click('Khóa tài khoản')
    await page.fill('dialog textarea','Xác nhận lệnh khóa có thời hạn.')
    await page.fill('dialog input[name=expiresAt]','2020-01-01T07:00')
    await click('Xác nhận')
    assert.equal(await page.locator('dialog input[name=expiresAt]').evaluate(n=>n.validity.customError),true)
    await page.fill('dialog input[name=expiresAt]','2099-01-01T07:00')
    await click('Xác nhận')
    await page.waitForSelector('dialog',{state:'detached'})
    await page.waitForSelector('tbody .s-LOCKED')
    page=await visit()
    await page.goto(origin+'/locked-appeal')
    await page.waitForSelector('.case-locked input[name=email]')
    await shot('locked',false)
    await page.fill('[name=email]',acc.email)
    await click('Nhận mã qua email')
    await page.waitForSelector('[name=code]')
    assert.ok(code)
    await page.fill('[name=code]',code)
    await page.fill('textarea','Xin xem xét lại lệnh khóa.')
    await click('Gửi khiếu nại')
    await page.getByText(/Đã tiếp nhận khiếu nại/).waitFor()
    console.log('UI_LOCKED_OK')
    page=adminTab
    await first()
    await decide('Mở khóa')
    await nav('dashboard')
    await page.selectOption('.gan-admin-period select','30')
    await page.waitForSelector('.gan-admin-chart')
    await page.evaluate(()=>document.documentElement.dataset.theme='dark')
    await shot('dark')
    await profile.update({permissions:['REPORT_REVIEW']})
    await page.goto(origin+'/admin')
    await page.waitForSelector('.gan-admin-table')
    assert.equal(await page.locator('.gan-admin-rail nav a').count(),2)
    await page.locator('.gan-admin-rail button[aria-label="Đăng xuất"]').click()
    await page.waitForURL(url=>url.pathname==='/admin/login')
    assert.deepEqual(errors,[])
    console.log('UI_RBAC_OK')
  } catch(err) {
    if(page) console.error('UI_BODY',page.url(),(await page.locator('body').innerText()).slice(-540))
    throw err
  } finally {
    await browser?.close()
    if(server?.listening) await new Promise(resolve=>require('../sockets').getIO().close(resolve))
    await sequelize.close()
  }
}
run().catch(err=>{console.error('UI_ERR',err.message,err.stack?.split('\n').slice(1,6)); process.exitCode=1})
