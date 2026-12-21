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

  function changed(broadcast = false) {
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
      if (active) sessionStorage.setItem('buildmart_token', session.access_token)
      else sessionStorage.removeItem('buildmart_token')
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
  async function request(route, options = {}) {
    const active = session
    if (!active) throw Object.assign(new Error('Please sign in'), { status: 401 })
    try {
      return await api(route, { ...options, token: active.access_token })
    } catch (e) {
      if (e.status === 401 && active === session) {
        session = null
        changed()
      }
      throw e
    }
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
      if (session) session = null
      else
        session = registering
          ? await api('auth/register', { body: { email, username, password } })
          : await api('auth/login', { body: { email, password } })
      changed(true)
      dialog.close()
    } catch (error) {
      message.textContent = [400, 401, 409].includes(error.status)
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
    pending = true
    display()
    try {
      const access_token = sessionStorage.getItem('buildmart_token')
      const user = await api('auth/me', { token: access_token })
      session = { user, access_token }
    } catch (error) {
      if (error.status === 401) remember(false)
      else message.textContent = 'Session unavailable. Please try again.'
    } finally {
      pending = false
      display()
    }
  }
  display()
  let ready = Promise.resolve()
  try {
    if (sessionStorage.getItem('buildmart_token')) ready = restore()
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
