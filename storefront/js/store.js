import { skuFor, idFor } from './api.js'
import { calculateCart, isValidPromo, setQuantity } from './shop.js'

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
    promo = localStorage.getItem('buildmart_promo') || ''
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

export function cartIds() {
  return Object.keys(items).map((key) => idFor(skuFor(key)))
}

export function getCart(products) {
  return calculateCart(products, items, promo)
}

export function changeQuantity(id, quantity) {
  setQuantity(items, id, quantity)
  save()
}

export function inCart(id) {
  return Boolean(items[id])
}

export function addProduct(id, amount = 1) {
  changeQuantity(id, (items[id] || 0) + amount)
}

export function applyPromo(code) {
  if (!isValidPromo(code)) return false
  promo = 'SAVE10'
  save()
  return true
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
