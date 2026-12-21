import { api } from './api.js'

export async function quoteCart(items, promoCode, signal) {
  const { data } = await api('cart/quote', {
    body: { items: items.map(({ sku, quantity }) => ({ sku, quantity })), promoCode },
    signal,
  })
  return data
}
