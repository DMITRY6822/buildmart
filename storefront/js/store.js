import { skuFor, idFor } from './api.js'
import { setQuantity } from './shop.js'

const key = 'buildmart_cart'
const items = Object.create(null)
let promo = ''

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]')
    for (const { id, quantity } of saved) {
      const sku = skuFor(id)
      if (sku && Number.isSafeInteger(quantity) && quantity > 0) {
        items[idFor(sku)] = quantity
      }
    }
    if (cartIds().length) promo = localStorage.getItem('buildmart_promo') || ''
  } catch {
    promo = ''
  }
}

function save() {
  const ids = cartIds()
  if (!ids.length) promo = ''
  try {
    const saved = ids.map((id) => ({ id, quantity: items[id] }))
    localStorage.setItem(key, JSON.stringify(saved))
    localStorage.setItem('buildmart_promo', promo)
  } catch {
    document.querySelector('#storage-warning').hidden = false
  }
  updateBadge()
}

function cartIds() {
  return Object.keys(items).map((key) => idFor(skuFor(key)))
}

export function cartItems() {
  return cartIds().map((id) => ({ sku: skuFor(id), quantity: items[id] }))
}

export function savedPromo() {
  return promo
}

export function changeQuantity(id, quantity) {
  setQuantity(items, id, quantity)
  save()
}

export function clearCart() {
  for (const id of cartIds()) delete items[id]
  save()
}

export function inCart(id) {
  return Boolean(items[id])
}

export function addProduct(id, amount = 1) {
  changeQuantity(id, (items[id] || 0) + amount)
}

export function rememberPromo(code) {
  if (promo === code) return
  promo = code
  save()
}

export function updateBadge() {
  const badge = document.querySelector('#badge')
  const count = Object.values(items).reduce((sum, n) => sum + n, 0)
  badge.textContent = count
  badge.hidden = count === 0
  badge.parentElement.setAttribute('aria-label', 'Cart (' + count + ')')
}

load()
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload()
})
window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === 'buildmart_promo') location.reload()
})
