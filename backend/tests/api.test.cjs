const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const base = 'http://127.0.0.1:8130/api'
async function call(path, method = 'GET', token, body, status = method === 'POST' ? 201 : 200, key) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify(body),
  })
  assert.equal(res.status, status, method + ' ' + path + ' returned ' + res.status)
  const result = res.status === 204 ? {} : await res.json()
  return { ...result, cache: res.headers.get('x-cache') }
}
const buyer = async () =>
  (
    await call('/auth/register', 'POST', null, {
      email: randomUUID() + '@example.com',
      password: randomUUID(),
    })
  ).access_token
test('Search in description, ranges, pagination and sorting', async () => {
  const q = await call(
    '/products?search=WEATHER&min_price=45&max_price=46&min_rating=3.5&limit=2&sort_by=price&order=asc',
  )
  assert.equal(q.items[0].sku, 'BM-005')
  assert.equal(q.meta.limit, 2)
  assert.equal(q.meta.current_page, 1)
  const p = await call('/products?page=2&limit=2&sort_by=title&order=desc')
  assert.equal(p.items.length, 2)
  assert.ok(p.items[0].title >= p.items[1].title)
  await call('/products?min_price=8&max_price=1', 'GET', null, undefined, 400)
  await call('/products?sort_by=bad', 'GET', null, undefined, 400)
})
test('Personal cart, catalog mutation, cache invalidation, discount and order snapshot', async (t) => {
  const admin = (
    await call('/auth/login', 'POST', null, {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    })
  ).access_token
  const a = await buyer(),
    b = await buyer()
  await call('/cart', 'GET', null, undefined, 401)
  await call(
    '/auth/register',
    'POST',
    null,
    { email: 'invalid@example.com', password: randomUUID(), role: 'admin' },
    400,
  )
  const title = randomUUID()
  const input = {
    title,
    description: 'Audit product',
    stock_quantity: 3,
    rating: 4.7,
    images: ['https://example.com/a', 'https://example.com/b', 'https://example.com/c'],
    price: 20,
  }
  const path = '/products?search=' + title
  assert.equal((await call(path)).cache, 'MISS')
  assert.equal((await call(path)).cache, 'HIT')
  await call('/products', 'POST', a, input, 403)
  await call('/products', 'POST', admin, { ...input, images: input.images.slice(1) }, 400)
  const product = await call('/products', 'POST', admin, input)
  const url = '/products/' + product.id
  let deleted = false
  t.after(async () => {
    if (!deleted) await call(url, 'DELETE', admin, undefined, 204)
  })
  assert.equal((await call(path)).cache, 'MISS')
  await call(url, 'PATCH', admin, { price: 25 })
  assert.equal((await call(path)).items[0].price, 25)
  const add = (token) => call('/cart/items', 'POST', token, { product_id: product.id, quantity: 1 })
  const line = (await add(a)).items[0]
  assert.equal((await call('/cart', 'GET', b)).items.length, 0)
  const item = '/cart/items/' + line.id
  await call(item, 'PATCH', b, { quantity: 3 }, 404)
  await call(item, 'DELETE', b, undefined, 404)
  await call(item, 'PATCH', a, { quantity: 4 }, 409)
  await call(item, 'PATCH', a, { quantity: 2 })
  await call('/cart/apply-promo', 'POST', a, { code: 'BAD' }, 400)
  const quote = await call('/cart/apply-promo', 'POST', a, { code: 'SAVE10' })
  assert.equal(quote.total, 45)
  const key = randomUUID(),
    order = () => call('/orders', 'POST', a, { address: 'Test', quoteId: quote.quoteId }, 201, key)
  const first = await order()
  assert.equal((await order()).data.documentId, first.data.documentId)
  assert.equal((await call('/cart', 'GET', a)).items.length, 0)
  assert.equal((await call(url)).stock_quantity, 1)
  const other = (await add(b)).items[0]
  await call('/cart/items/' + other.id, 'DELETE', b)
  await add(b)
  await call(url, 'DELETE', a, undefined, 403)
  await call(url, 'DELETE', admin, undefined, 204)
  deleted = true
  assert.equal((await call(path)).items.length, 0)
  assert.equal((await call('/cart', 'GET', b)).items.length, 0)
  assert.equal((await call('/orders/me', 'GET', a)).data[0].totalCents, 4500)
  assert.equal((await call('/orders/me', 'GET', b)).data.length, 0)
})
