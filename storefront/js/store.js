import { byIds, skuFor } from './api.js'
let account
let current
let generation = 0
export function updateBadge() {
  const count = current?.items.reduce((sum, i) => sum + i.quantity, 0) || 0
  const badge = document.querySelector('#badge')
  badge.textContent = count
  badge.hidden = !count
  badge.parentElement.setAttribute('aria-label', 'Cart (' + count + ')')
}
export const inCart = (id) => current?.items.some((i) => i.sku === skuFor(id))
export function showCart(cart) {
  current = cart
  updateBadge()
  window.dispatchEvent(new CustomEvent('cartchange', { detail: cart }))
}
export function clearCart() {
  generation++
  showCart(null)
}
export async function syncCart(route = 'cart', options = {}) {
  const active = ++generation
  if (account.user?.role !== 'customer') {
    showCart(null)
    return
  }
  const data = await account.request(route, options)
  if (active === generation) showCart(data)
}
export function connectCart(session) {
  account = session
  function load() {
    clearCart()
    syncCart().catch(() => window.dispatchEvent(new Event('carterror')))
  }
  account.ready.then(load)
  account.onChange(load)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
}
export async function addProduct(id, quantity = 1) {
  const user = await account.requireUser()
  if (!user) return false
  if (user.role !== 'customer') {
    alert('Please use a customer account.')
    return false
  }
  try {
    const [product] = await byIds([id])
    if (!product || user !== account.user) return false
    await syncCart('cart/items', { body: { product_id: product.documentId, quantity } })
    return true
  } catch (e) {
    alert(
      e.status === 409
        ? 'Not enough stock. Check the quantity in your cart.'
        : 'Could not add this product. Please try again.',
    )
    return false
  }
}
