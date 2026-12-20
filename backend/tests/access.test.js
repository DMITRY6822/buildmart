const test = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const testApp = require('./test-app')

test('registration, JWT, catalog permissions and audit events', async (t) => {
  const { app, request } = await testApp(t)
  const auditor = await app.service('admin::role').findOne({ code: 'buildmart-auditor' }, ['permissions'])
  assert.deepEqual(
    auditor.permissions.map((p) => [p.action, p.subject]),
    [['plugin::content-manager.explorer.read', 'api::catalog-event.catalog-event']],
  )
  const editor = await app.db.query('plugin::users-permissions.role').findOne({ where: { type: 'editor' } })
  const account = { username: 'customer', email: 'customer@example.test', password: randomUUID() }
  await request('/auth/local/register', {
    method: 'POST',
    body: { ...account, role: editor.id },
    status: 400,
  })
  const { user } = await request('/auth/local/register', { method: 'POST', body: account })
  const { jwt } = await request('/auth/local', {
    method: 'POST',
    body: { identifier: account.email, password: account.password },
  })
  assert.equal((await request('/users/me', { token: jwt })).id, user.id)
  await request('/users/me', { token: 'invalid', status: 401 })
  const saved = await app.db
    .query('plugin::users-permissions.user')
    .findOne({ where: { id: user.id }, populate: ['role'] })
  assert.equal(saved.role.type, 'authenticated')
  const staff = await app.plugin('users-permissions').service('user').add({
    username: 'staff',
    email: 'staff@example.test',
    password: account.password,
    provider: 'local',
    confirmed: true,
    role: editor.id,
  })
  const { jwt: token } = await request('/auth/local', {
    method: 'POST',
    body: { identifier: staff.email, password: account.password },
  })
  const category = await request('/categories', {
    method: 'POST',
    token,
    body: { data: { name: 'Paint', slug: 'paint' } },
    status: 201,
  })
  const body = { data: { name: 'White', sku: 'P1', priceCents: 100, category: category.data.documentId } }
  const draft = await request('/products?status=draft', { method: 'POST', token, body, status: 201 })
  const item = '/products/' + draft.data.documentId
  assert.equal((await request('/products?status=draft', { token })).data.length, 1)
  for (const client of [undefined, jwt]) {
    assert.equal((await request('/products', { token: client })).data.length, 0)
    await request('/products?status=draft', { token: client, status: 403 })
    await request(item + '?status=draft', { token: client, status: 403 })
    for (const route of ['/products', '/categories', '/tags']) {
      await request(route, { method: 'POST', token: client, body, status: 403 })
    }
    await request(item, { method: 'DELETE', token: client, status: 403 })
  }
  await request(item + '?status=published', { method: 'PUT', token, body: { data: { stock: 5 } } })
  assert.equal((await request(item)).data.stock, 5)
  await request(item, { method: 'DELETE', token, status: 204 })
  const events = await app.db
    .query('api::catalog-event.catalog-event')
    .findMany({ where: { target: draft.data.documentId }, orderBy: { id: 'asc' } })
  assert.deepEqual(
    events.map((event) => event.operation),
    ['publish', 'delete'],
  )
  assert.ok(events.every((event) => event.actor.endsWith(':' + staff.id)))
})
