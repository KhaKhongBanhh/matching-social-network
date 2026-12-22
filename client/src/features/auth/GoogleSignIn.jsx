import { useEffect, useRef, useState } from 'react'
import { useAuth } from './useAuth.js'

let googleScript

function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client?hl=vi'
    script.async = true

    function fail() {
      clearTimeout(timeout)
      script.remove()
      reject(new Error('Không tải được nút Google. Vui lòng thử lại.'))
    }

    const timeout = setTimeout(fail, 10000)
    script.onerror = fail
    script.onload = () => {
      const identity = window.google?.accounts?.id
      if (!identity) return fail()
      clearTimeout(timeout)
      resolve(identity)
    }
    document.head.append(script)
  }).catch(error => {
    googleScript = undefined
    throw error
  })
  return googleScript
}

export default function GoogleSignIn({ disabled = false }) {
  const { request, loginWithGoogle } = useAuth()
  const [available, setAvailable] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const host = useRef(null)
  const feedback = useRef(null)

  useEffect(() => { if (error) feedback.current?.focus() }, [error])

  useEffect(() => {
    if (!loginWithGoogle) return
    const controller = new AbortController()
    const { signal } = controller
    const element = host.current
    let resizeObserver
    let themeObserver
    let configured = false
    let submitted = false

    async function renderGoogleButton() {
      try {
        const { data } = await request('/v1/auth/google/config', { signal })
        if (signal.aborted || !data?.client_id || !data?.nonce) return
        configured = true
        setAvailable(true)
        const google = await loadGoogleIdentity()
        if (signal.aborted) return

        google.initialize({
          client_id: data.client_id,
          nonce: data.nonce,
          auto_select: false,
          callback: async ({ credential, state }) => {
            if (signal.aborted || submitted || element.closest('[inert]')) return
            if (state && state !== data.nonce) return
            submitted = true
            try {
              if (!credential) throw new Error('Google chưa trả thông tin đăng nhập.')
              await loginWithGoogle(credential)
            } catch (failure) {
              if (!signal.aborted && failure.name !== 'AbortError') {
                setError(failure.message || 'Chưa thể đăng nhập bằng Google. Vui lòng thử lại.')
              }
            }
          },
        })

        let lastWidth
        let lastTheme
        function draw() {
          if (submitted || signal.aborted) return
          const width = Math.min(400, Math.floor(element.clientWidth))
          const theme = document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline'
          if (!width || (width === lastWidth && theme === lastTheme)) return
          lastWidth = width
          lastTheme = theme
          element.replaceChildren()
          google.renderButton(element, {
            type: 'standard', size: 'large', text: 'continue_with', theme,
            locale: 'vi', width: String(width), state: data.nonce,
          })
        }

        resizeObserver = new ResizeObserver(draw)
        resizeObserver.observe(element)
        themeObserver = new MutationObserver(draw)
        themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] })
        draw()
      } catch (failure) {
        if (!signal.aborted && (configured || attempt > 0)) {
          setError(failure.message || 'Chưa thể kết nối với Google. Vui lòng thử lại.')
        }
      }
    }

    void renderGoogleButton()
    return () => {
      controller.abort()
      resizeObserver?.disconnect()
      themeObserver?.disconnect()
      element.replaceChildren()
    }
  }, [attempt, loginWithGoogle, request])

  return <div className="auth-google" hidden={!available}>
    <div className="auth-google-divider" aria-hidden="true">hoặc</div>
    <div ref={host} className="auth-google-button" hidden={Boolean(error)} inert={disabled} />
    {error && <>
      <p ref={feedback} className="form-error auth-google-error" role="alert" tabIndex={-1}>{error}</p>
      <button type="button" className="text-link auth-google-retry" disabled={disabled} onClick={() => {
        setError('')
        setAttempt(current => current + 1)
      }}>Thử lại với Google</button>
    </>}
  </div>
}
