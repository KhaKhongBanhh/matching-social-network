// Run from client with Playwright installed or set PLAYWRIGHT_PACKAGE to
// the absolute path of an installed Playwright or Playwright Core package.
// CHROME_PATH can point to installed Chrome. All API responses are fixtures.
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs/promises')
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright')

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const card = i => ({
  dating_profile_id: 'profile-' + i, user: { user_id: 'qa-' + i, full_name: 'Fixture ' + i },
  age: 28, media: [], is_active: true,
})

async function run() {
  const { build } = await import('vite')
  const { default: react } = await import('@vitejs/plugin-react')
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gan-m5-browser-'))
  const config = { root: path.join(__dirname, '..'), configFile: false, envFile: false,
    plugins: [react()], logLevel: 'error', build: { outDir } }
  let browser, page
  try {
    await build(config)
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    // Simulate a client with the wrong wall clock without changing browser timers.
    await page.addInitScript(() => {
      const NativeDate = window.Date
      const ahead = 48 * 60 * 60 * 1000
      window.Date = new Proxy(NativeDate, {
        apply: () => new NativeDate(NativeDate.now() + ahead).toString(),
        construct: (target, args) => Reflect.construct(target, args.length ? args : [NativeDate.now() + ahead]),
        get: (target, property) => property === 'now' ? () => NativeDate.now() + ahead : Reflect.get(target, property),
      })
    })
    const origin = 'http://localhost'
    const calls = [], swipes = [], batches = [], pageErrors = []
    const accepted = new Set()
    let next = 0, failOnce = true, enabled = true
    page.on('pageerror', error => pageErrors.push(error.message))
    await page.routeWebSocket('**/socket.io/**', () => {})
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname.startsWith('/socket.io')) return route.abort()
      if (!url.pathname.startsWith('/api/')) {
        const file = /^\/assets\/[\w.-]+$/.test(url.pathname) || url.pathname === '/brand.svg'
          ? url.pathname.slice(1) : 'index.html'
        return route.fulfill({ path: path.join(outDir, file) })
      }
      const endpoint = url.pathname.slice('/api/v1/'.length)
      let data = {}, meta
      if (endpoint === 'auth/refresh-token') data = { access_token: 'fixture-only' }
      if (endpoint === 'account/me') data = { account: { account_id: 'fixture' }, user: card(0).user }
      if (endpoint === 'dating/profile') data = { ...card(0), preferences: { min_age: 18, max_age: 50, preferred_gender: 'ANY' } }
      if (endpoint === 'dating/suggestions' || endpoint === 'dating/likes') {
        const incoming = endpoint === 'dating/likes'
        const batch = url.searchParams.get('batch') || 'batch-' + (++next)
        const servedAt = new Date().toISOString()
        batches.push({ endpoint, batch, servedAt })
        meta = { batch, next_batch: batch + 'R', current_page: 1, has_next: false, presentation_server_time: servedAt }
        data = Array.from({ length: 10 }, (_, index) => {
          const p = card(index + 1)
          const id = batch + '-' + p.dating_profile_id
          return { ...p, ...(enabled && {
            presentation_id: id, presentation_key: id,
            ...(incoming && { detail_presentation_id: id + 'D', detail_presentation_key: id + 'D' }),
          }) }
        })
      }
      if (endpoint === 'dating/events') {
        const body = route.request().postDataJSON()
        calls.push(body)
        if (failOnce) { failOnce = false; return route.abort('failed') }
        accepted.add(body.event_type + ':' + body.presentation_id)
      }
      if (endpoint === 'dating/swipe') {
        const body = route.request().postDataJSON()
        swipes.push(body)
        data = { direction: body.direction, is_match: false }
      }
      return route.fulfill({ json: { success: true, data, meta } })
    })
    await page.goto(origin + '/dating')
    const photo = page.locator('.dating-discover-grid .dating-card-photo')
    await photo.waitFor()
    await photo.scrollIntoViewIfNeeded()
    for (let i = 0; i < 60 && !accepted.size; i++) await pause(100)
    assert.equal(accepted.size, 1, '10 served, one portrait visible')
    assert.equal(calls.length, 2, 'network failure retried exactly once')
    assert.deepEqual(calls[0], calls[1])
    const firstDwell = Date.parse(calls[0].occurred_at) - Date.parse(batches.at(-1).servedAt)
    assert.ok(firstDwell >= 450 && firstDwell < 6000, 'impression time follows server clock plus browser dwell')
    const firstBatch = batches.at(-1).batch
    await page.reload()
    await photo.waitFor()
    await photo.scrollIntoViewIfNeeded()
    await pause(750)
    assert.equal(batches.at(-1).batch, firstBatch, 'reload carries slate')
    assert.equal(calls.at(-1).presentation_id, calls[0].presentation_id)
    assert.equal(accepted.size, 1)
    // Exercise a new presentation in the real page, initially outside the viewport.
    const shifted = await page.addStyleTag({ content: '.dating-discover-grid { transform: translateY(2200px) }' })
    await page.getByRole('button', { name: 'Làm mới' }).click()
    await photo.waitFor()
    await pause(680)
    assert.equal(accepted.size, 1)
    await page.evaluate(() => {
      const dialog = document.createElement('dialog')
      dialog.id = 'fixture-overlay'
      document.body.appendChild(dialog)
      dialog.showModal()
    })
    await shifted.evaluate(node => node.remove())
    await pause(680)
    assert.equal(accepted.size, 1, 'modal covers portrait')
    await page.locator('#fixture-overlay').evaluate(node => node.remove())
    await photo.scrollIntoViewIfNeeded()
    await pause(750)
    assert.equal(accepted.size, 2, 'uncovered portrait qualifies')
    // Send before the second card can dwell for 500 ms.
    const swipeButton = page.locator('.dating-action--skip')
    await swipeButton.click()
    await page.getByRole('article', { name: 'Hồ sơ Hẹn hò của Fixture 2' }).waitFor()
    await swipeButton.click()
    assert.equal(swipes[1].surface, 'DISCOVER')
    assert.ok(swipes[1].presentation_id)
    assert.ok(!calls.some(c => c.presentation_id === swipes[1].presentation_id), 'rapid swipe has no timed impression')
    await page.getByRole('link', { name: 'Đã thích bạn', exact: true }).click()
    const tile = page.locator('.dating-like-tile').first()
    await tile.waitFor()
    await tile.scrollIntoViewIfNeeded()
    await pause(750)
    const gridCount = calls.filter(e => e.surface === 'INCOMING_LIKES_GRID').length
    assert.ok(gridCount > 0 && gridCount < 10, 'only viewport grid tiles count')
    assert.ok(!calls.some(e => e.event_type === 'detail_open'))
    await tile.click()
    const dialog = page.locator('.dating-incoming-dialog')
    await dialog.waitFor()
    await pause(750)
    assert.equal(calls.filter(e => e.surface === 'INCOMING_LIKES_GRID').length, gridCount)
    assert.deepEqual(calls.filter(e => e.surface === 'INCOMING_LIKES_DETAIL').map(e => e.event_type), ['detail_open', 'card_impression'])
    await dialog.locator('.dating-action--like').click()
    assert.equal(swipes.at(-1).surface, 'INCOMING_LIKES_DETAIL')
    enabled = false
    await page.goto(origin + '/dating')
    await photo.waitFor()
    const before = calls.length
    await photo.scrollIntoViewIfNeeded()
    await pause(750)
    await swipeButton.click()
    assert.equal(calls.length, before, 'basic discovery needs no tracking token')
    assert.deepEqual(swipes.at(-1), { swiped_id: 'qa-1', direction: 'LEFT' })
    assert.deepEqual(pageErrors, [])
    console.log('Chrome', browser.version(), 'passed discovery 10:1, retry, timestamp with skewed client clock, refresh identity, offscreen/modal/rapid swipe, grid, detail and basic discovery')
  } catch (error) {
    if (page) console.error('Fixture page:', page.url(), (await page.locator('body').innerText()).slice(-650))
    throw error
  } finally {
    await browser?.close()
    await fs.rm(outDir, { recursive: true, force: true })
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
