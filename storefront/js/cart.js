import { byIds, skuFor, idFor, escapeHtml as html, retry } from './api.js'
import { cartIds, getCart, changeQuantity, applyPromo } from './store.js'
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

function cartRow({ product, quantity, total }) {
  const link = 'product.html?id=' + encodeURIComponent(product.id)
  return `<article class="row" data-id="${html(product.id)}">
    <a class="item" href="${link}">
      <img src="${html(product.images[0])}" alt="">
      <div><b>${html(product.name)}</b><small>${html(product.category)}</small></div>
    </a>
    <div class="unit"><small>Price: </small><b>${money(product.price)}</b></div>
    <div class="stepper">
      <button data-change="-1" aria-label="Decrease ${html(product.name)}" ${quantity === 1 ? 'disabled' : ''}>−</button>
      <b>${quantity}</b>
      <button data-change="1" aria-label="Increase ${html(product.name)}">+</button>
    </div>
    <div class="line-total"><small>Total:</small><b>${money(total)}</b></div>
    <button class="remove" data-change="0" aria-label="Remove ${html(product.name)}">${icon('trash')}<span>Remove</span></button>
  </article>`
}

let products = []
const notice = document.createElement('div')
notice.className = 'notice'
notice.setAttribute('role', 'status')
document.querySelector('main').prepend(notice)

function render() {
  const unavailable = cartIds().filter((id) => !products.some((product) => product.id === id))
  notice.hidden = !unavailable.length
  notice.replaceChildren()
  for (const id of unavailable) {
    const line = document.createElement('p')
    const remove = document.createElement('button')
    remove.className = 'outline'
    remove.textContent = 'Remove'
    remove.onclick = () => {
      changeQuantity(id, 0)
      render()
    }
    line.append(skuFor(id) + ' is no longer available. ', remove)
    notice.append(line)
  }
  const cart = getCart(products)
  document.querySelector('#empty').hidden = cart.count > 0
  document.querySelector('#cart').hidden = cart.count === 0
  rows.innerHTML = cart.rows.map(cartRow).join('')
  document.querySelector('#totals').innerHTML = `
    <p>Subtotal <span>${money(cart.subtotal)}</span></p>
    <p>Tax (8%) <span>${money(cart.tax)}</span></p>
    ${cart.discount ? `<p class="success">SAVE10 (−10%) <span>−${money(cart.discount)}</span></p>` : ''}
    <h2>Total <span>${money(cart.total)}</span></h2>`
  if (cart.discount) {
    code.value = 'SAVE10'
    code.disabled = true
    submit.disabled = true
    submit.textContent = 'Applied'
    message.className = 'success'
    message.textContent = '10% discount applied'
  }
}

rows.onclick = (event) => {
  const button = event.target.closest('button')
  if (!button) return
  const id = idFor(skuFor(button.closest('article').dataset.id))
  const row = getCart(products).rows.find((row) => row.product.id === id)
  const delta = Number(button.dataset.change)
  changeQuantity(id, delta ? row.quantity + delta : 0)
  render()
  const next = rows.querySelector(`[data-id="${CSS.escape(String(id))}"] [data-change="${delta}"]`)
  if (next && !next.disabled) next.focus({ preventScroll: true })
}

code.oninput = () => {
  submit.disabled = !code.value.trim()
  message.textContent = ''
  code.removeAttribute('aria-invalid')
}

form.onsubmit = (event) => {
  event.preventDefault()
  if (!code.value.trim()) return
  if (applyPromo(code.value)) {
    render()
  } else {
    message.textContent = 'Неверный промокод'
    code.setAttribute('aria-invalid', 'true')
  }
}

async function loadCart() {
  notice.textContent = 'Loading cart…'
  try {
    products = await byIds(cartIds())
    render()
  } catch {
    retry(notice, loadCart, 'Cart unavailable. Your items are saved.')
  }
}
loadCart()
