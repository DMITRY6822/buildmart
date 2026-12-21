const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const testApp = require('./test-app')
const seed = require('../scripts/seed')

test('order history and management', async (t) => {
  const { app, request, adminRequest } = await testApp(t)
  const accounts = []
  await seed(app, (account) => accounts.push(account))
  const login = ({ email, password }) =>
    request('/auth/local', { method: 'POST', body: { identifier: email, password } })
  const buyer = await login(accounts[0])
  const editor = await login(accounts[1])
  const other = await request('/auth/local/register', {
    method: 'POST',
    body: { username: 'other', email: 'other@example.test', password: randomUUID() },
  })
  const token = buyer.jwt
  const items = [{ sku: 'BM-005', quantity: 1 }]
  const { data: quote } = await request('/cart/quote', { method: 'POST', body: { items } })
  async function buy(customer, address) {
    const { data } = await request('/orders', {
      method: 'POST',
      token: customer.jwt,
      body: { items, quoteId: quote.quoteId, address },
      idempotencyKey: randomUUID(),
      status: 201,
    })
    return data
  }

  const first = await buy(buyer, '10 Example St')
  const detail = '/orders/' + first.documentId
  await t.test('empty history and indistinguishable missing and foreign orders', async () => {
    const empty = await request('/orders/me', { token: other.jwt })
    assert.deepEqual(empty.data, [])
    assert.equal(empty.meta.pagination.total, 0)
    const foreign = await request(detail, { token: other.jwt, status: 404 })
    const missing = await request('/orders/missing', { token: other.jwt, status: 404 })
    assert.deepEqual(foreign, missing)
  })

  const second = await buy(buyer, '11 Example St')
  const theirs = await buy(other, '12 Example St')
  await t.test('only buyers can read history and the storefront cannot change status', async () => {
    for (const route of ['/orders/me', detail]) {
      await request(route, { status: 403 })
      await request(route, { token: editor.jwt, status: 403 })
      await request(route, { token: 'invalid', status: 401 })
    }
    await request('/orders', { token, status: 404 })
    await request(detail, { method: 'PUT', token, body: { orderStatus: 'completed' }, status: 405 })
    await request(detail, { method: 'DELETE', token, status: 405 })
  })

  await t.test('only owned orders are counted, newest first, with original prices', async () => {
    const products = app.documents('api::product.product')
    const paint = await products.findFirst({ status: 'published', filters: { sku: 'BM-005' } })
    await products.update({
      documentId: paint.documentId,
      status: 'published',
      data: { priceCents: 5000, name: 'New paint' },
    })
    const query = '?filters[owner][id]=' + other.user.id + '&populate=*&fields[0]=requestKey'
    const history = await request('/orders/me' + query, { token })
    assert.deepEqual(history.data, [second, first])
    assert.equal(history.meta.pagination.total, 2)
    assert.deepEqual((await request(detail + query, { token })).data, first)
    assert.deepEqual((await request('/orders/me', { token: other.jwt })).data, [theirs])
    await request('/orders/' + theirs.documentId + query, { token, status: 404 })
    const page = await request('/orders/me?page=2&pageSize=1', { token })
    assert.deepEqual(page.data, [first])
    assert.deepEqual(page.meta.pagination, { page: 2, pageSize: 1, total: 2, pageCount: 2 })
    for (const invalid of ['page=0', 'page=1.5', 'pageSize=101', 'pageSize=1&pageSize=2']) {
      await request('/orders/me?' + invalid, { token, status: 400 })
    }
  })

  const roles = app.service('admin::role')
  await t.test('default editorial roles cannot manage orders', async () => {
    for (const code of ['strapi-editor', 'strapi-author']) {
      const role = await roles.findOne({ code }, ['permissions'])
      assert.ok(role.permissions.some((p) => p.subject === 'api::product.product'))
      assert.ok(!role.permissions.some((p) => p.subject === 'api::order.order'))
    }
  })

  await t.test('Content Manager can change only the status and the buyer sees it immediately', async () => {
    const manager = await roles.findOne({ code: 'buildmart-order-manager' })
    const credentials = { email: 'manager@example.test', password: randomUUID() }
    await app.service('admin::user').create({
      ...credentials,
      firstname: 'Order',
      lastname: 'Manager',
      isActive: true,
      roles: [manager.id],
    })
    const { data } = await adminRequest('/admin/login', { method: 'POST', body: credentials })
    const auth = { token: data.accessToken }
    const init = await adminRequest('/content-manager/init', auth)
    const schema = init.data.contentTypes.find((model) => model.uid === 'api::order.order')
    // Hidden required fields must not block form validation when the manager saves.
    assert.ok(!('requestKey' in schema.attributes || 'requestHash' in schema.attributes))
    const collection = '/content-manager/collection-types/api::order.order'
    const url = collection + '/' + first.documentId
    const list = await adminRequest(collection, auth)
    assert.equal(list.results.length, 3)
    assert.ok(list.results.every((row) => !('requestKey' in row || 'requestHash' in row)))
    const order = (await adminRequest(url, auth)).data
    assert.deepEqual(order.items, first.items)
    assert.equal(order.orderStatus, 'pending')
    assert.ok(!('requestKey' in order || 'requestHash' in order))
    await adminRequest(collection, { ...auth, method: 'POST', body: {}, status: 403 })
    await adminRequest(url, { ...auth, method: 'DELETE', status: 403 })
    await adminRequest(url, { ...auth, method: 'PUT', body: { orderStatus: 'unknown' }, status: 400 })
    const orders = app.documents('api::order.order')
    const saved = await orders.findOne({ documentId: first.documentId })
    const change = await adminRequest(url, {
      ...auth,
      method: 'PUT',
      body: {
        orderStatus: 'shipped',
        address: 'Changed',
        totalCents: 0,
        items: [],
        owner: other.user.id,
        requestKey: 'Changed',
        requestHash: 'Changed',
      },
    })
    assert.ok(!('requestKey' in change.data || 'requestHash' in change.data))
    const after = await orders.findOne({ documentId: first.documentId })
    assert.equal(after.requestKey, saved.requestKey)
    assert.equal(after.requestHash, saved.requestHash)
    const updated = { ...first, orderStatus: 'shipped' }
    assert.deepEqual((await request(detail, { token })).data, updated)
    assert.deepEqual((await request('/orders/me', { token })).data, [second, updated])
    await request(detail, { token: other.jwt, status: 404 })
  })
})
