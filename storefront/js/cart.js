import { idFor, productFrom, escapeHtml as html, retry } from './api.js'
import { quoteCart } from './quote.js'
import { cartItems, savedPromo, changeQuantity, rememberPromo, clearCart } from './store.js'
import { account, money } from './layout.js'
import { sendOrder } from './checkout.js'
import { icon } from './icons.js'

const rows = document.querySelector('#rows')
const form = document.querySelector('#promo')
const code = document.querySelector('#code')
const submit = form.querySelector('button')
const message = document.querySelector('#message')

document.querySelector('#empty a').insertAdjacentHTML('beforeend', icon('arrow'))
document.querySelector('.summary button').insertAdjacentHTML('beforeend', icon('arrow'))
document.querySelector('.shipping p').insertAdjacentHTML('afterbegin', icon('calendar'))
document.querySelector('.shipping p:last-child').insertAdjacentHTML('afterbegin', icon('pin'))

function cartRow(item) {
  const { sku, quantity } = item
  const line = lines.get(sku)
  const product = productFrom({
    sku,
    name: line?.name ?? sku,
    priceCents: line?.priceCents,
    category: { name: line?.category },
    images: line?.imageUrl ? [{ url: line.imageUrl }] : [],
  })
  const link = 'product.html?id=' + encodeURIComponent(product.id)
  return `<article class="row" data-id="${html(product.id)}" data-sku="${html(sku)}">
    <a class="item" href="${link}">
      <img src="${html(product.images[0])}" alt="">
      <div><b>${html(product.name)}</b><small>${html(product.category)}</small></div>
    </a>
    <div class="unit"><small>Price: </small><b>${line ? money(product.price) : '—'}</b></div>
    <div class="stepper">
      <button data-change="-1" aria-label="Decrease ${html(product.name)}" ${quantity === 1 ? 'disabled' : ''}>−</button>
      <b>${quantity}</b>
      <button data-change="1" ${line && quantity >= line.stock ? 'disabled' : ''} aria-label="Increase ${html(product.name)}">+</button>
    </div>
    <div class="line-total"><small>Total:</small><b>${line && !pending && line.quantity === quantity ? money(line.lineTotalCents / 100) : '—'}</b></div>
    <button class="remove" data-change="0" aria-label="Remove ${html(product.name)}">${icon('trash')}<span>Remove</span></button>
  </article>`
}

const notice = document.querySelector('#cart-notice')
const totals = document.querySelector('#totals')
const checkout = document.querySelector('#checkout')
const cart = document.querySelector('#cart')
const empty = document.querySelector('#empty')
const lines = new Map()
let controller
let pending = false
let currentQuote

function drawRows() {
  const focused = rows.contains(document.activeElement) ? document.activeElement : null
  const id = focused?.closest('article')?.dataset.id
  const change = focused?.dataset.change
  rows.innerHTML = cartItems().map(cartRow).join('')
  if (id && change) {
    const row = rows.querySelector('[data-id="' + CSS.escape(id) + '"]')
    row?.querySelector('[data-change="' + change + '"]')?.focus({ preventScroll: true })
  }
}

function showTotals(quote) {
  const { subtotalCents, taxCents, discountCents, totalCents, promoCode } = quote
  totals.innerHTML = `
    <p>Subtotal <span>${money(subtotalCents / 100)}</span></p>
    <p>Tax (8%) <span>${money(taxCents / 100)}</span></p>
    ${promoCode ? `<p class="success">${html(promoCode)} (−10%) <span>−${money(discountCents / 100)}</span></p>` : ''}
    <h2>Total <span>${money(totalCents / 100)}</span></h2>`
  checkout.disabled = false
}

function useQuote(quote) {
  currentQuote = quote
  lines.clear()
  for (const item of quote.items) lines.set(item.sku, item)
  rememberPromo(quote.promoCode)
  showTotals(quote)
}

function showIssues(issues) {
  notice.hidden = false
  for (const { sku, available } of issues) {
    const line = document.createElement('p')
    const name = lines.get(sku)?.name ?? sku
    line.append(name + (available ? ' • Only ' + available + ' available. ' : ' is no longer available. '))
    const choice = (quantity, label) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'outline'
      button.textContent = label
      button.onclick = () => {
        changeQuantity(idFor(sku), quantity)
        refresh()
      }
      line.append(button)
    }
    if (available) choice(available, 'Use ' + available)
    choice(0, 'Remove')
    notice.append(line)
  }
}

function updateForm() {
  const applied = savedPromo()
  if (applied) code.value = applied
  code.disabled = pending || Boolean(applied)
  submit.textContent = applied ? 'Remove' : 'Apply'
  submit.disabled = pending || !code.value.trim()
}

async function refresh(candidate = savedPromo()) {
  controller?.abort()
  controller = new AbortController()
  const { signal } = controller
  const items = cartItems()
  notice.hidden = true
  notice.replaceChildren()
  message.textContent = ''
  message.className = ''
  code.removeAttribute('aria-invalid')
  empty.hidden = items.length > 0
  cart.hidden = items.length === 0
  currentQuote = null
  checkout.disabled = true
  if (!items.length) {
    rows.replaceChildren()
    totals.replaceChildren()
    return
  }
  pending = true
  updateForm()
  drawRows()
  totals.setAttribute('aria-busy', 'true')
  totals.textContent = 'Updating total…'
  let rejected = false
  try {
    let quote
    try {
      quote = await quoteCart(items, candidate, signal)
    } catch (error) {
      if (signal.aborted || error.details?.code !== 'INVALID_PROMO') throw error
      rejected = true
      rememberPromo('')
      quote = await quoteCart(items, '', signal)
    }
    if (signal.aborted) return
    useQuote(quote)
    if (rejected) {
      message.textContent = 'Неверный промокод'
      message.setAttribute('lang', 'ru')
      code.setAttribute('aria-invalid', 'true')
    } else if (quote.promoCode) {
      message.removeAttribute('lang')
      message.textContent = '10% discount applied'
      message.className = 'success'
    } else if (!candidate) {
      code.value = ''
    }
  } catch (error) {
    if (signal.aborted) return
    totals.textContent = 'Total unavailable'
    notice.hidden = false
    if (error.details?.code === 'UNAVAILABLE_ITEMS') {
      showIssues(error.details.issues)
    } else if (error.details?.code === 'INVALID_CART') {
      notice.textContent = 'Check your quantities and keep up to 100 different items in the cart.'
    } else {
      retry(notice, () => refresh(candidate), 'Could not update the total. Your items are saved.')
    }
  } finally {
    if (!signal.aborted) {
      pending = false
      totals.removeAttribute('aria-busy')
      updateForm()
      drawRows()
    }
  }
}

rows.onclick = (event) => {
  const button = event.target.closest('button[data-change]')
  if (!button) return
  const sku = button.closest('article').dataset.sku
  const item = cartItems().find((item) => item.sku === sku)
  if (!item) return
  const delta = Number(button.dataset.change)
  changeQuantity(idFor(sku), delta ? item.quantity + delta : 0)
  refresh()
}

code.oninput = () => {
  updateForm()
  message.textContent = ''
  code.removeAttribute('aria-invalid')
}
form.onsubmit = (event) => {
  event.preventDefault()
  if (!pending && code.value.trim()) refresh(savedPromo() ? '' : code.value.trim())
}

const dialog = document.querySelector('#checkout-dialog')
const checkoutForm = document.querySelector('#checkout-form')
const address = document.querySelector('#address')
const feedback = document.querySelector('#checkout-message')
const place = document.querySelector('#place-order')
const dismiss = dialog.querySelector('.dismiss')
const confirmation = document.querySelector('#confirmation')
let buyerId
let sending = false
let confirming = false

function review() {
  const { items, subtotalCents, taxCents, discountCents, promoCode, totalCents } = currentQuote
  const row = (label, cents) =>
    `<div><span>${label}</span><b>${cents < 0 ? '−' : ''}${money(Math.abs(cents) / 100)}</b></div>`
  document.querySelector('#review').innerHTML = `
    <section aria-label="Items">${items
      .map((item) => row(html(item.name) + ' × ' + item.quantity, item.lineTotalCents))
      .join('')}</section>
    ${row('Subtotal', subtotalCents)}
    ${row('Tax (8%)', taxCents)}
    ${promoCode ? row(html(promoCode) + ' discount', -discountCents) : ''}
    ${row('Total', totalCents)}`
  place.textContent = confirming ? 'Confirm new total' : 'Place order'
}

checkout.onclick = async () => {
  const user = await account.requireUser()
  if (!user || !currentQuote || dialog.open || sending) return
  if (buyerId !== user.id) address.value = ''
  buyerId = user.id
  document.querySelector('#buyer-name').textContent = 'Ordering as ' + user.username
  feedback.textContent = ''
  confirming = false
  review()
  dialog.showModal()
}
dismiss.onclick = () => dialog.close()
dialog.oncancel = (event) => {
  if (sending) event.preventDefault()
}
address.oninput = () => address.setCustomValidity('')
account.onChange(() => {
  if (buyerId === undefined || account.user?.id === buyerId) return
  dialog.close()
  checkoutForm.reset()
  address.setCustomValidity('')
  document.querySelector('#buyer-name').textContent = ''
  document.querySelector('#review').replaceChildren()
  buyerId = undefined
  if (!confirmation.hidden) {
    confirmation.hidden = true
    empty.hidden = false
    document.querySelector('#order-number').textContent = ''
    document.querySelector('#order-total').textContent = ''
  }
})

function confirmed(order) {
  clearCart()
  currentQuote = null
  dialog.close()
  checkoutForm.reset()
  cart.hidden = true
  notice.hidden = true
  confirmation.hidden = false
  document.querySelector('.confirmed-icon').innerHTML = icon('check')
  document.querySelector('#order-number').textContent = '#' + order.documentId
  document.querySelector('#order-total').textContent = money(order.totalCents / 100)
  document.querySelector('#success-title').focus()
}

checkoutForm.onsubmit = async (event) => {
  event.preventDefault()
  if (sending || !currentQuote || !dialog.open || buyerId !== account.user?.id) return
  if (!address.value.trim()) {
    address.setCustomValidity('Enter a delivery address.')
    address.reportValidity()
    return
  }
  const buyer = buyerId
  sending = true
  address.readOnly = dismiss.disabled = place.disabled = true
  feedback.textContent = ''
  place.textContent = 'Placing order…'
  try {
    const order = await sendOrder(account, currentQuote, address.value)
    if (buyer === buyerId) confirmed(order)
  } catch (error) {
    if (error.status === 401) {
      dialog.close()
      notice.hidden = false
      notice.textContent = 'Your session expired. Sign in again to check out.'
      return
    }
    if (buyer !== buyerId) return
    const { code, quote } = error.details ?? {}
    if (code === 'QUOTE_CHANGED' && quote) {
      const previous = money(currentQuote.totalCents / 100)
      confirming = true
      useQuote(quote)
      drawRows()
      review()
      feedback.textContent =
        'Prices changed. Previous total ' + previous + '. Review the new prices and confirm again.'
    } else if (code === 'UNAVAILABLE_ITEMS' || code === 'STOCK_CHANGED') {
      dialog.close()
      await refresh()
      if (currentQuote) {
        notice.hidden = false
        notice.textContent = 'Stock changed. Review your cart before checking out again.'
      }
      notice.scrollIntoView({ block: 'center' })
      return
    } else if (code === 'KEY_REUSED') {
      feedback.textContent =
        'An order was already received. Enter the original address to recover its receipt.'
    } else if (error.status === 403) {
      feedback.textContent = 'Please sign in with a customer account to place an order.'
    } else if (error.status === 400) {
      feedback.textContent = 'Check your address and cart, then try again.'
    } else {
      feedback.textContent = 'Could not confirm your order. Retry with the same address to avoid a duplicate.'
    }
    feedback.focus()
  } finally {
    sending = false
    address.readOnly = dismiss.disabled = place.disabled = false
    place.textContent = confirming ? 'Confirm new total' : 'Place order'
  }
}

refresh()
