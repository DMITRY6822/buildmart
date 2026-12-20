const test = require('node:test')
const assert = require('node:assert/strict')
const testApp = require('./test-app')
const seed = require('../scripts/seed')

test('cart quotes use published catalog prices and never reserve stock', async (t) => {
  const { app, request } = await testApp(t)
  const accounts = []
  await seed(app, (account) => accounts.push(account))
  const quote = (body, status = 200, token) => request('/cart/quote', { method: 'POST', body, status, token })
  const paint = { sku: 'BM-005', quantity: 1 }
  const wood = { sku: 'BM-002', quantity: 1 }
  const items = [paint, wood]
  const { data } = await quote({
    items: [{ ...paint, priceCents: 1 }, wood],
    promoCode: ' save10 ',
    taxCents: 0,
    discountCents: 5000,
    totalCents: 0,
  })
  assert.deepEqual(
    data.items.map((line) => [line.sku, line.quantity, line.priceCents, line.lineTotalCents]),
    [
      ['BM-005', 1, 4599, 4599],
      ['BM-002', 1, 8999, 8999],
    ],
  )
  assert.match(data.items[0].imageUrl, /^\/uploads\//)
  assert.equal(data.items[0].category, 'Paint & Coatings')
  assert.equal(data.promoCode, 'SAVE10')
  assert.equal(data.subtotalCents, 13598)
  assert.equal(data.taxCents, 1088)
  assert.equal(data.discountCents, 1469)
  assert.equal(data.totalCents, 13217)

  const { email, password } = accounts[0]
  const { jwt } = await request('/auth/local', { method: 'POST', body: { identifier: email, password } })
  const regular = (await quote({ items }, 200, jwt)).data
  assert.equal(regular.discountCents, 0)
  assert.equal(regular.totalCents, 14686)
  const doubled = (await quote({ items: [{ ...paint, quantity: 2 }, wood], promoCode: 'SAVE10' })).data
  assert.equal(doubled.items[0].lineTotalCents, 9198)
  assert.equal(doubled.totalCents, 17688)

  const invalid = await quote({ items, promoCode: 'SAVE20' }, 400)
  assert.equal(invalid.error.message, 'Неверный промокод')
  assert.equal(invalid.error.details.code, 'INVALID_PROMO')
  for (const body of [
    {},
    { items: [] },
    { items: [null] },
    { items: [paint, paint] },
    { items: [{ ...paint, sku: '  ' }] },
    { items: Array(101).fill(paint) },
    { items, promoCode: 42 },
    ...[0, -1, 1.5, '1', Number.MAX_SAFE_INTEGER + 1].map((quantity) => ({
      items: [{ ...paint, quantity }],
    })),
  ])
    await quote(body, 400)

  const unavailable = await quote(
    {
      items: [
        { sku: 'BM-DRAFT', quantity: 1 },
        { sku: 'unknown', quantity: 1 },
        { ...paint, quantity: 51 },
        wood,
      ],
    },
    409,
  )
  assert.deepEqual(unavailable.error.details.issues, [
    { sku: 'BM-DRAFT', available: 0 },
    { sku: 'unknown', available: 0 },
    { sku: 'BM-005', available: 50 },
  ])
  assert.ok(!unavailable.data)
  const products = app.documents('api::product.product')
  const { documentId, stock } = await products.findFirst({ status: 'published', filters: { sku: paint.sku } })
  assert.equal(stock, 50)
  await products.update({ documentId, data: { priceCents: 5 } })
  assert.equal((await quote({ items: [paint] })).data.totalCents, 4967)
  await products.publish({ documentId })
  const rounded = (await quote({ items: [paint], promoCode: 'SAVE10' })).data
  assert.equal(rounded.discountCents, 1)
  assert.equal(rounded.totalCents, 4)
})
