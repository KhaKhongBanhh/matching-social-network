const storageKey = 'gan:appearance'
const modes = ['light', 'dark', 'system']
const themeColors = { light: '#f7f4f0', dark: '#1e1d26' }
const normalize = value => modes.includes(value) ? value : 'light'

export function createAppearanceStore(browser, document) {
  let storage
  let preference = 'light'
  try {
    storage = browser.localStorage
    preference = normalize(storage.getItem(storageKey))
  } catch { /* Keep the default when storage is unavailable. */ }

  const systemTheme = browser.matchMedia?.('(prefers-color-scheme: dark)')
  const themeColor = document.querySelector('meta[name="theme-color"]')
  const listeners = new Set()

  function applyTheme() {
    const theme = preference === 'system' ? (systemTheme?.matches ? 'dark' : 'light') : preference
    document.documentElement.dataset.theme = theme
    if (themeColor) themeColor.content = themeColors[theme]
  }

  function update(value) {
    if (preference === value) return
    preference = value
    applyTheme()
    listeners.forEach(listener => listener())
  }

  function onSystemChange() {
    if (preference === 'system') applyTheme()
  }

  function onStorageChange(event) {
    if (!storage || event.storageArea !== storage || (event.key !== storageKey && event.key !== null)) return
    // Read the latest value so events queued before a local change cannot undo it.
    try { update(normalize(storage.getItem(storageKey))) } catch { /* Keep the in-memory preference. */ }
  }

  applyTheme()
  systemTheme?.addEventListener?.('change', onSystemChange)
  browser.addEventListener('storage', onStorageChange)

  return {
    getSnapshot: () => preference,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setPreference(value) {
      if (!modes.includes(value)) return
      try { storage?.setItem(storageKey, value) } catch { /* Apply now even if it cannot be saved. */ }
      update(value)
    },
    dispose() {
      systemTheme?.removeEventListener?.('change', onSystemChange)
      browser.removeEventListener('storage', onStorageChange)
      listeners.clear()
    },
  }
}

export const appearanceStore = typeof window === 'undefined' ? null : createAppearanceStore(window, document)

if (import.meta.hot) import.meta.hot.dispose(() => appearanceStore.dispose())
