const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { access } = require('node:fs/promises')
const testApp = require('./test-app')
const seed = require('../scripts/seed')

test('repeatable demo import with original IDs, galleries and separate API accounts', async (t) => {
  const { app, request } = await testApp(t)
  const accounts = []
  const collect = (account) => accounts.push(account)
  await seed(app, collect)
  await seed(app, collect)
  assert.equal(accounts.length, 2)
  const tokens = []
  for (const { email, password } of accounts) {
    const { jwt } = await request('/auth/local', { method: 'POST', body: { identifier: email, password } })
    tokens.push(jwt)
  }
  await request('/products?status=draft', { token: tokens[0], status: 403 })
  const drafts = await request('/products?status=draft', { token: tokens[1] })
  assert.equal(drafts.data.length, 7)
  assert.ok(drafts.data.some((row) => row.sku === 'BM-DRAFT'))
  assert.equal((await request('/categories')).data.length, 5)
  assert.equal((await request('/tags')).data.length, 2)
  assert.equal(await app.db.query('plugin::upload.file').count(), 18)
  assert.equal(await app.db.query('plugin::users-permissions.user').count(), 2)
  const { products } = await import('../../storefront/js/products.js')
  const { data } = await request('/products?populate=*')
  assert.equal(data.length, 6)
  for (const item of products) {
    const row = data.find((product) => product.sku === 'BM-' + String(item.id).padStart(3, '0'))
    assert.equal(row.name, item.name)
    assert.equal(row.priceCents, Math.round(item.price * 100))
    assert.equal(row.category.name, item.category)
    assert.deepEqual(row.specs, item.specs)
    assert.ok(row.tags.length)
    assert.deepEqual(
      row.images.map((file) => file.name),
      item.images.map((relative) => 'buildmart-' + path.basename(relative)),
    )
    for (const file of row.images) await access(path.join(app.dirs.static.public, file.url))
  }
})
