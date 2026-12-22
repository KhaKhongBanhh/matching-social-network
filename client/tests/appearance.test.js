import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { createAppearanceStore } from '../src/features/settings/appearanceStore.js'

const storageKey = 'gan:appearance'
const colors = { light: '#f7f4f0', dark: '#1e1d26' }

function setup(saved, prefersDark = false) {
  let value = saved
  const media = Object.assign(new EventTarget(), { matches: prefersDark })
  const storage = {
    getItem(key) { assert.equal(key, storageKey); return value },
    setItem(key, next) { assert.equal(key, storageKey); value = next },
  }
  const browser = Object.assign(new EventTarget(), { matchMedia: () => media, localStorage: storage })
  const meta = { content: colors.light }
  const document = { documentElement: { dataset: { theme: 'light' } }, querySelector: () => meta }
  const expectTheme = theme => {
    assert.equal(document.documentElement.dataset.theme, theme)
    assert.equal(meta.content, colors[theme])
  }
  const setSystem = dark => {
    media.matches = dark
    media.dispatchEvent(new Event('change'))
  }
  return { browser, document, storage, expectTheme, setSystem }
}

test('first-paint bootstrap applies the same theme as runtime preferences', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const bootstrap = html.match(/<script>(.*?)<\/script>/s)[1]
  for (const [saved, prefersDark, theme] of [
    [null, true, 'light'], ['invalid', true, 'light'], ['light', true, 'light'],
    ['dark', false, 'dark'], ['system', true, 'dark'], ['system', false, 'light'],
  ]) {
    const { browser, document, storage, expectTheme } = setup(saved, prefersDark)
    runInNewContext(bootstrap, { window: browser, document, localStorage: storage })
    expectTheme(theme)
    const store = createAppearanceStore(browser, document)
    expectTheme(theme)
    store.dispose()
  }
})

test('theme selection applies immediately, persists, and follows OS changes only in system mode', () => {
  const { browser, document, expectTheme, setSystem, storage } = setup(null, true)
  const store = createAppearanceStore(browser, document)
  const seen = []
  const unsubscribe = store.subscribe(() => seen.push(store.getSnapshot()))
  expectTheme('light')
  store.setPreference('dark')
  expectTheme('dark')
  setSystem(false)
  expectTheme('dark')
  store.setPreference('system')
  assert.equal(storage.getItem(storageKey), 'system')
  expectTheme('light')
  setSystem(true)
  expectTheme('dark')
  assert.deepEqual(seen, ['dark', 'system'])
  unsubscribe()
  store.dispose()
})

test('tabs use the latest saved preference, including after storage is cleared', () => {
  const { browser, document, expectTheme, storage } = setup('light')
  const store = createAppearanceStore(browser, document)
  const changed = (key, newValue, storageArea = storage) =>
    browser.dispatchEvent(Object.assign(new Event('storage'), { key, newValue, storageArea }))
  storage.setItem(storageKey, 'dark')
  changed(storageKey, 'light', {})
  expectTheme('light')
  changed(storageKey, 'light')
  expectTheme('dark')
  assert.equal(store.getSnapshot(), 'dark')

  storage.setItem(storageKey, null)
  changed(null, null)
  expectTheme('light')
  assert.equal(store.getSnapshot(), 'light')
  store.dispose()
})

test('changes remain usable for the current page when browser storage is unavailable', () => {
  const { browser, document, expectTheme } = setup()
  Object.defineProperty(browser, 'localStorage', { get() { throw new Error('Storage is unavailable') } })
  const store = createAppearanceStore(browser, document)
  store.setPreference('dark')
  expectTheme('dark')
  assert.equal(store.getSnapshot(), 'dark')
  store.dispose()
})
