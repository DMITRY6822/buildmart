import { idFor, productFrom, escapeHtml as html, retry } from './api.js'
import { quoteCart } from './quote.js'
import { cartItems, savedPromo, changeQuantity, rememberPromo } from './store.js'
import { money } from './layout.js'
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
const checkout = document.querySelector('.summary button')
const cart = document.querySelector('#cart')
const empty = document.querySelector('#empty')
const lines = new Map()
let controller
let pending = false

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
    lines.clear()
    for (const item of quote.items) lines.set(item.sku, item)
    rememberPromo(quote.promoCode)
    showTotals(quote)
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

refresh()
