import test from 'node:test'
import assert from 'node:assert/strict'
import { quoteCart } from '../storefront/js/quote.js'

test('В запрос попадают только артикулы, количество и промокод', async (t) => {
  const items = [{ sku: 'BM-005', quantity: 2 }]
  const data = { items, totalCents: 9876, promoCode: 'SAVE10' }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).pathname, '/api/cart/quote')
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), { items, promoCode: 'SAVE10' })
    return Response.json({ data })
  })
  const quote = await quoteCart([{ ...items[0], priceCents: 1 }], 'SAVE10')
  assert.deepEqual(quote, data)
})

test('Витрина различает отклонённый код, нехватку товара и сбой сервера', async (t) => {
  for (const [status, details] of [
    [400, { code: 'INVALID_PROMO' }],
    [409, { code: 'UNAVAILABLE_ITEMS', issues: [{ sku: 'A', available: 1 }] }],
    [500, undefined],
  ]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      status === 500 ? new Response('error', { status }) : Response.json({ error: { details } }, { status }),
    )
    await assert.rejects(quoteCart([{ sku: 'A', quantity: 2 }], 'BAD'), (error) => {
      assert.equal(error.status, status)
      assert.deepEqual(error.details, details)
      return true
    })
    fetch.mock.restore()
  }
})

test('Ошибка сети не меняет сохранённые позиции и скидку', async (t) => {
  const entries = new Map([
    ['buildmart_cart', JSON.stringify([{ id: 5, quantity: 1 }])],
    ['buildmart_promo', 'SAVE10'],
  ])
  const storage = { getItem: (key) => entries.get(key), setItem: (key, value) => entries.set(key, value) }
  const globals = {
    localStorage: storage,
    window: { addEventListener() {} },
    document: { querySelector: () => ({ parentElement: { setAttribute() {} } }) },
  }
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else delete globalThis[key]
    })
  }
  const store = await import('../storefront/js/store.js')
  store.changeQuantity(5, 2)
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('offline')
  })
  await assert.rejects(quoteCart(store.cartItems(), store.savedPromo()), /offline/)
  assert.deepEqual(store.cartItems(), [{ sku: 'BM-005', quantity: 2 }])
  assert.deepEqual(JSON.parse(entries.get('buildmart_cart')), [{ id: 5, quantity: 2 }])
  assert.equal(entries.get('buildmart_promo'), 'SAVE10')
  store.changeQuantity(5, 0)
  assert.equal(entries.get('buildmart_promo'), '')
})
