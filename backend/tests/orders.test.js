const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const testApp = require('./test-app')
const seed = require('../scripts/seed')

test('orders', async (t) => {
  const { app, request } = await testApp(t)
  const accounts = []
  await seed(app, (account) => accounts.push(account))
  const login = ({ email, password }) =>
    request('/auth/local', { method: 'POST', body: { identifier: email, password } })
  const buyer = await login(accounts[0])
  const editor = await login(accounts[1])
  const other = await request('/auth/local/register', {
    method: 'POST',
    body: {
      username: 'second-buyer',
      email: 'other@example.test',
      password: randomUUID(),
    },
  })
  const orders = app.documents('api::order.order')
  const products = app.documents('api::product.product')
  const product = (sku, status = 'published') => products.findFirst({ status, filters: { sku } })
  const quote = async (payload) => (await request('/cart/quote', { method: 'POST', body: payload })).data
  const place = (body, idempotencyKey, status, token = buyer.jwt) =>
    request('/orders', {
      method: 'POST',
      body,
      token,
      status,
      idempotencyKey,
    })
  const paint = 'BM-005'
  const wood = 'BM-002'
  const items = [
    { sku: paint, quantity: 1 },
    { sku: wood, quantity: 1 },
  ]
  const cart = { items, promoCode: 'SAVE10' }
  const { quoteId } = await quote(cart)
  const payload = { ...cart, quoteId, address: '10 Example St' }
  await t.test('rejects guests, editors and incomplete or invalid requests', async () => {
    await place(payload, randomUUID(), 403, null)
    await place(payload, randomUUID(), 401, 'invalid-token')
    await place(payload, randomUUID(), 403, editor.jwt)
    await place(payload, undefined, 400)
    await place({ ...payload, address: '   ' }, randomUUID(), 400)
    await place({ ...payload, quoteId: undefined }, randomUUID(), 400)
    await place({ ...payload, promoCode: 'BAD' }, randomUUID(), 400)
    await place({ ...payload, items: [{ sku: wood, quantity: -1 }] }, randomUUID(), 400)
    assert.equal(await orders.count(), 0)
  })
  await t.test('saves server values and one order for simultaneous retries', async () => {
    const key = randomUUID()
    const { documentId } = await product(paint)
    await products.update({ documentId, data: { name: 'Unpublished paint' } })
    const input = { ...payload, owner: other.user.id, totalCents: 0, orderStatus: 'completed' }
    const results = await Promise.all([place(input, key, [200, 201]), place(input, key, [200, 201])])
    const created = results.find((result) => !result.meta.replayed)
    const replay = results.find((result) => result.meta.replayed)
    assert.deepEqual(replay.data, created.data)
    assert.equal(await orders.count(), 1)
    const saved = await orders.findOne({ documentId: created.data.documentId, populate: ['owner'] })
    assert.equal(saved.owner.id, buyer.user.id)
    assert.equal(saved.address, payload.address)
    assert.equal(saved.orderStatus, 'pending')
    assert.deepEqual(
      [saved.subtotalCents, saved.taxCents, saved.discountCents, saved.totalCents],
      [13598, 1088, 1469, 13217],
    )
    assert.equal(saved.items[0].name, 'Exterior Paint Set')
    assert.equal(saved.items[0].priceCents, 4599)
    assert.ok(!('requestKey' in created.data || 'requestHash' in created.data || 'owner' in created.data))
    assert.equal((await product(paint)).stock, 49)
    assert.equal((await product(paint, 'draft')).stock, 49)
    assert.equal((await product(paint, 'draft')).name, 'Unpublished paint')
    assert.equal((await product(paint)).name, 'Exterior Paint Set')
    const conflict = await place({ ...payload, address: 'Different' }, key, 409)
    assert.equal(conflict.error.details.code, 'KEY_REUSED')
    const second = await place(payload, key, 201, other.jwt)
    assert.notEqual(created.data.documentId, second.data.documentId)
    assert.equal((await product(wood)).stock, 48)
    await products.update({ documentId, status: 'published', data: { priceCents: 5000 } })
    const retried = await place({ ...payload, items: [...items].reverse() }, key, 200)
    assert.equal(retried.data.items[0].priceCents, 4599)
    assert.equal(retried.data.totalCents, 13217)
    assert.equal((await product(paint)).stock, 48)
  })
  await t.test('price changes require explicit confirmation before charging stock', async () => {
    const key = randomUUID()
    const response = await place(payload, key, 409)
    const { code, quote: fresh } = response.error.details
    assert.equal(code, 'QUOTE_CHANGED')
    assert.notEqual(fresh.quoteId, quoteId)
    assert.equal((await product(wood)).stock, 48)
    assert.equal(await orders.count(), 2)
    const result = await place({ ...payload, quoteId: fresh.quoteId }, key, 201)
    assert.equal(result.data.totalCents, fresh.totalCents)
    assert.equal((await product(wood)).stock, 47)
  })
  await t.test('an exception during order insertion rolls back all stock updates', async () => {
    const before = await orders.count()
    const fresh = await quote(cart)
    const unsubscribe = app.db.lifecycles.subscribe({
      models: ['api::order.order'],
      beforeCreate() {
        throw new Error('test insertion failure')
      },
    })
    try {
      const response = await place({ ...payload, quoteId: fresh.quoteId }, randomUUID(), 500)
      assert.equal(response.error.status, 500)
      assert.doesNotMatch(response.error.message, /test insertion failure/)
    } finally {
      unsubscribe()
    }
    assert.equal(await orders.count(), before)
    for (const sku of [paint, wood]) {
      assert.equal((await product(sku)).stock, 47)
      assert.equal((await product(sku, 'draft')).stock, 47)
    }
  })
  await t.test('only one customer can buy the last unit', async () => {
    const before = await orders.count()
    const { documentId } = await product(wood)
    await products.update({ documentId, status: 'published', data: { stock: 1 } })
    const fresh = await quote(cart)
    const attempt = { ...payload, quoteId: fresh.quoteId }
    const results = await Promise.all(
      [buyer, other].map((account) => place(attempt, randomUUID(), [201, 409], account.jwt)),
    )
    assert.equal(results.filter((result) => result.data).length, 1)
    assert.equal(results.find((result) => result.error).error.details.code, 'UNAVAILABLE_ITEMS')
    assert.equal(await orders.count(), before + 1)
    assert.equal((await product(wood)).stock, 0)
    assert.equal((await product(wood, 'draft')).stock, 0)
    assert.equal((await product(paint)).stock, 46)
  })
})
