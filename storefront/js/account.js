import { api } from './api.js'
import { icon } from './icons.js'

export function setupAccount() {
  const trigger = document.querySelector('#account')
  const dialog = document.createElement('dialog')
  dialog.id = 'account-dialog'
  dialog.setAttribute('aria-labelledby', 'account-title')
  dialog.innerHTML = `
    <button class="dismiss" aria-label="Close">×</button>
    <h2 id="account-title"></h2>
    <form>
      <label>Username<input name="username" autocomplete="username" minlength="3" required></label>
      <label>Email<input name="email" type="email" autocomplete="email" required></label>
      <label>Password<input name="password" type="password" minlength="6" required></label>
      <p role="alert"></p>
      <a class="primary" id="my-orders" href="orders.html" hidden>${icon('box')} My orders</a>
      <button class="primary"></button>
      <button class="mode" type="button"></button>
    </form>`
  document.body.append(dialog)
  const form = dialog.querySelector('form')
  const submit = form.querySelector('button.primary')
  const orders = form.querySelector('#my-orders')
  const mode = form.querySelector('.mode')
  const message = form.querySelector('p')
  const title = dialog.querySelector('h2')
  let registering = false
  let session
  let pending = false
  const changes = new EventTarget()
  const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('buildmart_auth') : null
  let generation = 0

  function changed(broadcast = false) {
    generation++
    remember(Boolean(session))
    display()
    changes.dispatchEvent(new Event('change'))
    if (broadcast) tabs?.postMessage('changed')
  }

  // A different tab may have replaced the shared refresh cookie.
  tabs?.addEventListener('message', () => {
    session = null
    dialog.close()
    changed()
  })

  function remember(active) {
    try {
      if (active) sessionStorage.setItem('buildmart_signed_in', '1')
      else sessionStorage.removeItem('buildmart_signed_in')
    } catch {
      document.querySelector('#storage-warning').hidden = false
    }
  }
  function display() {
    const signedIn = Boolean(session)
    const label = signedIn ? 'My account' : 'Sign in'
    trigger.innerHTML = icon('user') + '<span>' + label + '</span>'
    trigger.setAttribute('aria-label', label)
    trigger.disabled = pending
    submit.disabled = pending
    orders.hidden = !signedIn || pending
    submit.className = signedIn ? 'outline' : 'primary'
    mode.disabled = pending
    const action = registering ? 'Create account' : 'Sign in'
    title.textContent = signedIn ? session.user.username : action
    submit.textContent = pending ? 'Please wait…' : signedIn ? 'Sign out' : action
    mode.hidden = signedIn
    mode.textContent = registering ? 'Already registered? Sign in' : 'Create an account'
    for (const input of form.querySelectorAll('input')) {
      input.disabled = signedIn || (input.name === 'username' && !registering)
      input.parentElement.hidden = input.disabled
    }
    form.elements.password.autocomplete = registering ? 'new-password' : 'current-password'
  }
  async function refresh(refreshToken) {
    const { jwt } = await api('auth/refresh', { body: { refreshToken } })
    const user = await api('users/me', { token: jwt })
    return { jwt, user }
  }
  async function request(route, options = {}) {
    const active = session
    const expired = () => Object.assign(new Error('Please sign in again'), { status: 401 })
    if (!active) throw expired()
    try {
      return await api(route, { ...options, token: active.jwt })
    } catch (error) {
      if (error.status !== 401 || active !== session || options.signal?.aborted) throw error
    }
    let fresh
    try {
      fresh = await refresh()
    } catch (error) {
      if (![400, 401, 403].includes(error.status)) throw error
    }
    if (session !== active) throw expired()
    if (fresh?.user.id !== active.user.id) {
      session = null
      changed()
      throw expired()
    }
    session = fresh
    return api(route, { ...options, token: fresh.jwt })
  }
  trigger.onclick = () => {
    registering = false
    form.reset()
    display()
    dialog.showModal()
  }
  dialog.querySelector('.dismiss').onclick = () => dialog.close()
  dialog.onclose = () => {
    form.reset()
    message.textContent = ''
  }
  mode.onclick = () => {
    registering = !registering
    message.textContent = ''
    display()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (pending) return
    const { email, username, password } = Object.fromEntries(new FormData(form))
    pending = true
    message.textContent = ''
    display()
    try {
      if (session) {
        try {
          await api('auth/logout', { token: session.jwt, body: {} })
        } catch (error) {
          if (error.status !== 401) throw error
          try {
            const fresh = await refresh()
            await api('auth/logout', { token: fresh.jwt, body: {} })
          } catch (expired) {
            if (![400, 401, 403].includes(expired.status)) throw expired
          }
        }
        session = null
      } else {
        const result = registering
          ? await api('auth/local/register', { body: { email, username, password } })
          : await api('auth/local', { body: { identifier: email, password } })
        if (!result.jwt) {
          message.textContent = 'Confirm your email before signing in.'
          return
        }
        // Registration returns a refresh token in JSON. Exchange it once for the HttpOnly cookie.
        if (result.refreshToken) {
          const fresh = await refresh(result.refreshToken)
          session =
            fresh.user.id === result.user.id
              ? fresh
              : await api('auth/local', { body: { identifier: email, password } })
        } else {
          session = result
        }
      }
      changed(true)
      dialog.close()
    } catch (error) {
      message.textContent =
        error.status === 400
          ? registering
            ? 'Check the details or try another email.'
            : 'Check your email and password.'
          : 'Could not reach your account. Please try again.'
    } finally {
      pending = false
      display()
    }
  }

  async function restore() {
    const started = generation
    pending = true
    display()
    try {
      const restored = await refresh()
      if (started === generation) session = restored
    } catch (error) {
      if ([400, 401, 403].includes(error.status)) remember(false)
      else message.textContent = 'Session unavailable. Please sign in again.'
    } finally {
      pending = false
      display()
    }
  }
  display()
  let ready = Promise.resolve()
  try {
    if (sessionStorage.getItem('buildmart_signed_in')) ready = restore()
  } catch {
    remember(false)
  }
  return {
    ready,
    request,
    get user() {
      return session?.user
    },
    onChange(listener) {
      changes.addEventListener('change', listener)
    },
    async requireUser() {
      await ready
      if (!session) {
        trigger.click()
        if (dialog.open)
          await new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }))
      }
      return session?.user
    },
  }
}
