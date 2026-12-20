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
      <button class="primary"></button>
      <button class="mode" type="button"></button>
    </form>`
  document.body.append(dialog)
  const form = dialog.querySelector('form')
  const submit = form.querySelector('.primary')
  const mode = form.querySelector('.mode')
  const message = form.querySelector('p')
  const title = dialog.querySelector('h2')
  let registering = false
  let session
  let pending = false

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
      remember(Boolean(session))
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
    pending = true
    display()
    try {
      session = await refresh()
    } catch (error) {
      if ([400, 401, 403].includes(error.status)) remember(false)
      else message.textContent = 'Session unavailable. Please sign in again.'
    } finally {
      pending = false
      display()
    }
  }
  display()
  try {
    if (sessionStorage.getItem('buildmart_signed_in')) restore()
  } catch {
    remember(false)
  }
}
