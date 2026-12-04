// Run from client with Playwright installed or set PLAYWRIGHT_PACKAGE to an
// existing Playwright Core package. CHROME_PATH selects installed Chrome.
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs/promises')
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright')

const catalog = {
  taxonomy_version: 1, max_interest_tags: 3,
  goals: [{ id: 'long_term', label: 'Mối quan hệ lâu dài' }],
  interest_groups: [{ id: 'leisure', label: 'Giải trí', tags: [
    { id: 'photography', label: 'Nhiếp ảnh' }, { id: 'music', label: 'Âm nhạc' }, { id: 'reading', label: 'Đọc sách' },
  ] }],
}
const reason = { schema_version: 3, surface: 'DISCOVER', code: 'LEARNED_INTEREST_MATCH', interest_tag_id: 'photography' }
const photoReason = 'Bạn đang quan tâm đến nhiếp ảnh. Người này cũng chọn nhiếp ảnh trong hồ sơ Hẹn hò.'
const user = { user_id: 'viewer-qa', full_name: 'Tài khoản thử' }
const card = { dating_profile_id: 'profile-peer', user: { user_id: 'peer-qa', full_name: 'Hồ sơ thử' },
  age: 29, media: [], is_active: true, interest_tags: ['photography'] }

async function run() {
  const { build } = await import('vite')
  const { default: react } = await import('@vitejs/plugin-react')
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gan-m7-browser-'))
  let browser
  try {
    await build({ root: path.join(__dirname, '..'), configFile: false, envFile: false, plugins: [react()],
      logLevel: 'error', build: { outDir } })
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
    const state = { dating: 'normal', social: 'normal', restored: false, failWrite: false }
    const requests = [], errors = []
    let suggestionRequests = 0
    const scopes = {
      dating_personalization: { granted: true, epoch: 1 },
      social_personalization: { granted: true, epoch: 1 },
      evaluation_training: { granted: false, epoch: 0 },
    }
    const profile = () => ({
      version: 1, declared_interests: ['music'],
      learned_social_interests: scopes.social_personalization.granted && state.social !== 'suppressed' ?
        [{ topic_id: 'reading', state: state.social, affinity_ready: false }] : [],
      learned_dating_preferences: scopes.dating_personalization.granted && state.dating !== 'suppressed' && !state.restored ?
        [{ topic_id: 'photography', state: state.dating, affinity_ready: true }] : [],
      controls: ['social', 'dating'].flatMap(source => state[source] === 'normal' ? [] :
        [{ source, topic_id: source === 'dating' ? 'photography' : 'reading', state: state[source] }]),
    })
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    await context.routeWebSocket('**/socket.io/**', () => {})
    await context.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== 'http://localhost' || url.pathname.startsWith('/socket.io')) return route.abort()
      if (!url.pathname.startsWith('/api/')) {
        const asset = /^\/assets\/[\w.-]+$/.test(url.pathname) || url.pathname === '/brand.svg'
        return route.fulfill({ path: path.join(outDir, asset ? url.pathname.slice(1) : 'index.html') })
      }
      const endpoint = url.pathname.slice('/api/v1/'.length)
      const mutation = route.request().method() === 'PUT' ? route.request().postDataJSON() : null
      let data = {}, meta
      if (endpoint === 'auth/refresh-token') data = { access_token: 'fixture-only' }
      if (endpoint === 'account/me') data = { account: { account_id: 'fixture', username: 'qa',
        email: 'qa@example.test', is_email_verified: true }, user, profile: { privacy_level: 'FRIENDS' } }
      if (endpoint === 'settings/ai-consent/scopes') {
        if (mutation && state.failConsent) return route.fulfill({ status: 409, json: { success: false } })
        if (mutation) scopes[mutation.scope] = { granted: mutation.granted, epoch: mutation.expected_epoch + 1 }
        data = { version: 1, scopes }
      }
      if (endpoint === 'settings/ai-consent/interests') {
        if (mutation) {
          requests.push(mutation)
          if (state.failWrite) return route.fulfill({ status: 503, json: { success: false } })
          if (state[mutation.source] === 'suppressed' && mutation.state === 'normal') state.restored = true
          state[mutation.source] = mutation.state
        }
        data = profile()
      }
      if (endpoint === 'dating/catalog') data = catalog
      if (endpoint === 'dating/profile') data = { ...card, user,
        preferences: { min_age: 18, max_age: 50, preferred_gender: 'ANY' } }
      if (endpoint === 'dating/suggestions') {
        suggestionRequests++
        data = [{ ...card, match_reasons: state.dating === 'suppressed' || state.restored ? [] : [reason] }]
        meta = { batch: 'fixture-batch', next_batch: 'fixture-next' }
      }
      return route.fulfill({ json: { success: true, data, meta } })
    })
    const settings = await context.newPage()
    settings.on('pageerror', error => errors.push(error.message))
    await settings.goto('http://localhost/settings?tab=privacy')
    const panel = settings.getByRole('region', { name: 'Sở thích gợi ý' })
    const datingTopics = panel.getByRole('region', { name: 'Từ Hẹn hò' })
    const socialTopics = panel.getByRole('region', { name: 'Từ Bảng tin' })
    await settings.getByRole('link', { name: 'Xem sở thích gợi ý' }).click()
    await panel.getByText('Âm nhạc', { exact: true }).waitFor()
    await datingTopics.getByText('Nhiếp ảnh', { exact: true }).waitFor()
    await socialTopics.getByText('Đọc sách', { exact: true }).waitFor()
    if (process.env.M7_SCREENSHOT_DIR) await panel.screenshot({ path: path.join(process.env.M7_SCREENSHOT_DIR, 'desktop.png') })
    await settings.setViewportSize({ width: 390, height: 844 })
    assert.equal(await settings.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    assert.equal(await panel.evaluate(node => node.scrollWidth <= node.clientWidth), true)
    if (process.env.M7_SCREENSHOT_DIR) await panel.screenshot({ path: path.join(process.env.M7_SCREENSHOT_DIR, 'mobile.png') })

    const discovery = await context.newPage()
    discovery.on('pageerror', error => errors.push(error.message))
    await discovery.goto('http://localhost/dating')
    await discovery.getByText(photoReason, { exact: true }).waitFor()
    const reduce = datingTopics.getByRole('button', { name: 'Giảm ưu tiên Nhiếp ảnh' })
    await settings.bringToFront()
    await reduce.focus()
    await settings.keyboard.press('Enter')
    await datingTopics.getByText('Đã giảm ưu tiên', { exact: true }).waitFor()
    assert.deepEqual(requests.at(-1), { source: 'dating', topic_id: 'photography', state: 'reduced' })

    const before = suggestionRequests
    await datingTopics.getByRole('button', { name: 'Xóa chủ đề Nhiếp ảnh' }).click()
    await datingTopics.getByText('Đã xóa · Đang chặn suy luận').waitFor()
    assert.deepEqual(requests.at(-1), { source: 'dating', topic_id: 'photography', state: 'suppressed' })
    await discovery.getByText(photoReason, { exact: true }).waitFor({ state: 'hidden' })
    assert.ok(suggestionRequests > before, 'open Discover tab fetched fresh reasons after user removed a topic')
    await datingTopics.getByRole('button', { name: 'Bật suy luận lại Nhiếp ảnh' }).click()
    await datingTopics.getByText('Chưa có chủ đề được nhận biết từ nguồn này.').waitFor()

    state.failWrite = true
    await socialTopics.getByRole('button', { name: 'Giảm ưu tiên Đọc sách' }).click()
    await panel.getByText('Chưa xác nhận được thay đổi. Hãy tải lại trước khi chỉnh tiếp.').waitFor()
    state.failWrite = false
    await panel.getByRole('button', { name: 'Tải lại sở thích' }).click()
    await socialTopics.getByText('Đọc sách', { exact: true }).waitFor()
    const manage = settings.getByRole('button', { name: 'Quản lý quyền dữ liệu AI' })
    const socialSwitch = settings.getByRole('switch', { name: 'Cá nhân hóa từ chủ đề Bảng tin' })
    await settings.getByText('Đã bật 2 trong 3 quyền').waitFor()
    assert.equal(await manage.getAttribute('aria-expanded'), 'false')
    await manage.focus()
    await settings.keyboard.press('Enter')
    assert.equal(await settings.getByRole('switch').count(), 3)
    await settings.setViewportSize({ width: 320, height: 700 })
    assert.equal(await settings.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    if (process.env.M7_SCREENSHOT_DIR) await manage.locator('xpath=ancestor::section[1]').screenshot({ path: path.join(process.env.M7_SCREENSHOT_DIR, 'privacy-mobile.png') })
    const training = settings.getByRole('switch', { name: 'Đóng góp dữ liệu để đánh giá và huấn luyện AI' })
    await training.focus()
    await settings.keyboard.press('Space')
    await settings.getByText('Đã bật 3 trong 3 quyền').waitFor()
    assert.equal(await training.isChecked(), true)
    state.failConsent = true
    await socialSwitch.click()
    await settings.getByText('Chưa xác nhận được trạng thái quyền').waitFor()
    assert.equal(await socialSwitch.count(), 0)
    state.failConsent = false
    await settings.getByRole('button', { name: 'Tải lại trạng thái' }).click()
    await settings.getByText('Đã bật 3 trong 3 quyền').waitFor()
    assert.equal(await socialSwitch.isChecked(), true)
    await socialSwitch.click()
    await socialTopics.getByText('Chưa có chủ đề được nhận biết từ nguồn này.').waitFor()
    await panel.getByText('Âm nhạc', { exact: true }).waitFor()
    assert.equal(scopes.social_personalization.granted, false)

    await settings.reload()
    await settings.getByText('Đã bật 2 trong 3 quyền').waitFor()
    await manage.click()
    assert.equal(await socialSwitch.isChecked(), false)
    assert.equal(await training.isChecked(), true)
    await manage.click()
    assert.equal(await settings.getByRole('switch').count(), 0)
    await panel.getByText('Âm nhạc', { exact: true }).waitFor()
    assert.equal(await settings.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    assert.equal(await panel.evaluate(node => node.scrollWidth <= node.clientWidth), true)
    assert.deepEqual(errors, [])
    console.log('Chrome', browser.version(), 'passed 1280/390 Settings, private sources, keyboard, topic controls, cross-tab reason refresh, consent revoke and write recovery')
  } finally {
    await browser?.close()
    await fs.rm(outDir, { recursive: true, force: true })
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
