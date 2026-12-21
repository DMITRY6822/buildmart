import { account } from './layout.js'
import { icon } from './icons.js'
import { orderCard, orderHistory } from './order-history.js'

const customer = document.querySelector('#customer')
const state = document.querySelector('#history-state')
const history = document.querySelector('#history')
const refresh = document.querySelector('#refresh-orders')
const pages = document.querySelector('#order-pages')
const previous = document.querySelector('#previous')
const next = document.querySelector('#next')
let page = 1
let controller

function showState(title, message, label, action) {
  state.hidden = false
  state.innerHTML = `<span class="box-icon">${icon('box')}</span>
    <h2>${title}</h2><p>${message}</p><button class="primary">${label}</button>`
  state.querySelector('button').onclick = action
}

function clear() {
  controller?.abort()
  history.replaceChildren()
  customer.textContent = ''
  pages.querySelector('span').textContent = ''
  pages.hidden = refresh.hidden = true
  state.hidden = false
  state.textContent = ''
}

async function load(target = 1) {
  clear()
  const user = account.user
  if (!user) {
    showState(
      'Sign in to view your orders',
      'Your purchase history is linked to your account.',
      'Sign in',
      () => account.requireUser(),
    )
    return
  }
  customer.textContent = user.username
  controller = new AbortController()
  const { signal } = controller
  state.textContent = 'Loading your orders…'
  try {
    const { data, meta } = await orderHistory(account, target, signal)
    if (signal.aborted || user.id !== account.user?.id) return
    page = target
    refresh.hidden = false
    if (!data.length) {
      if (page > 1) return load()
      showState('No orders yet', 'Your first order will appear here.', 'Browse products', () =>
        location.assign('catalog.html'),
      )
      return
    }
    state.hidden = true
    history.innerHTML = data.map((order, index) => orderCard(order, index === 0)).join('')
    const { pageCount } = meta.pagination
    pages.hidden = pageCount <= 1
    pages.querySelector('span').textContent = 'Page ' + page + ' of ' + pageCount
    previous.disabled = page === 1
    next.disabled = page === pageCount
  } catch (error) {
    if (signal.aborted || user.id !== account.user?.id) return
    if (error.status === 403) {
      showState(
        'Customer account required',
        'Sign out and use a customer account to see your orders.',
        'My account',
        () => document.querySelector('#account').click(),
      )
    } else {
      showState('Could not load orders', 'Check your connection and try again.', 'Try again', () =>
        load(target),
      )
    }
  }
}

function changePage(target) {
  document.querySelector('h1').focus()
  load(target)
}

refresh.onclick = () => load(page)
previous.onclick = () => changePage(page - 1)
next.onclick = () => changePage(page + 1)
window.addEventListener('pagehide', clear)
account.onChange(() => load())
account.ready.then(() => load())
