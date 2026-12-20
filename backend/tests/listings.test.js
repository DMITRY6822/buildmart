const test = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const path = require('node:path')

async function prepareCatalog(app) {
  const role = await app.db.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
    populate: ['permissions'],
  })
  for (const action of [
    'api::product.product.find',
    'api::product.product.findOne',
    'api::category.category.find',
    'api::tag.tag.find',
  ]) {
    if (!role.permissions.some((permission) => permission.action === action)) {
      await app.db.query('plugin::users-permissions.permission').create({ data: { role: role.id, action } })
    }
  }
  const categories = app.documents('api::category.category')
  const wood = await categories.create({ data: { name: 'Wood & Lumber', slug: 'wood-and-lumber' } })
  const other = await categories.create({ data: { name: 'Materials', slug: 'materials' } })
  const tag = await app.documents('api::tag.tag').create({ data: { name: 'Bestseller', slug: 'bestseller' } })
  const products = app.documents('api::product.product')
  for (const [sku, name, priceCents, rating, category] of [
    ['BM-001', 'Cement', 2499, 5, other],
    ['BM-002', 'Premium Lumber', 8999, 4.5, wood],
    ['BM-003', 'Red Bricks', 89, 4, other],
    ['BM-004', 'Steel', 34999, 5, other],
    ['BM-005', 'Exterior Paint', 4599, 3.5, other],
    ['BM-006', 'Plywood Sheets', 5299, 4.5, wood],
  ]) {
    await products.create({
      status: 'published',
      data: {
        sku,
        name,
        priceCents,
        rating,
        category: category.documentId,
        tags: sku === 'BM-006' ? [tag.documentId] : [],
        isFeatured: rating >= 4.5,
      },
    })
  }
  return products.create({ data: { name: 'Primer', sku: 'BM-DRAFT', isFeatured: true } })
}

test('public catalog filters, sorting, pagination and featured products', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'buildmart-listings-'))
  process.env.DATABASE_FILENAME = path.join(directory, 'test.db')
  const app = require('@strapi/strapi').createStrapi()
  t.after(async () => {
    await app.destroy()
    await rm(directory, { recursive: true, force: true })
  })
  await app.load()
  const draft = await prepareCatalog(app)
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const base = 'http://127.0.0.1:' + app.server.httpServer.address().port + '/api'
  async function request(route, { status = 200 } = {}) {
    const response = await fetch(base + route)
    assert.equal(response.status, status, route)
    return response.json()
  }
  const list = (params = {}) => request('/products?' + new URLSearchParams(params))
  const skus = async (params) => (await list(params)).data.map((item) => item.sku)
  const first = await list({ sort: 'priceCents:asc', pageSize: 2 })
  assert.deepEqual(first.meta.pagination, { page: 1, pageSize: 2, pageCount: 3, total: 6 })
  assert.deepEqual(
    first.data.map((item) => item.priceCents),
    [89, 2499],
  )
  assert.deepEqual(await skus({ page: 2, pageSize: 2, sort: 'priceCents:asc' }), ['BM-005', 'BM-006'])
  assert.deepEqual(await skus({ q: 'lUmBeR', sort: 'priceCents:desc' }), ['BM-002', 'BM-006'])
  assert.deepEqual(await skus({ q: 'BM-003' }), ['BM-003'])
  assert.deepEqual(await skus({ tag: 'bestseller' }), ['BM-006'])
  assert.deepEqual(
    await skus({
      category: 'Wood & Lumber',
      minPriceCents: 5299,
      maxPriceCents: 5299,
      minRating: 4.5,
      tag: 'bestseller',
      isFeatured: true,
    }),
    ['BM-006'],
  )
  assert.deepEqual(await skus({ category: 'wood-and-lumber', sort: 'name:asc' }), ['BM-006', 'BM-002'])
  assert.deepEqual(await skus({ isFeatured: false, sort: 'name:desc' }), ['BM-003', 'BM-005'])
  assert.deepEqual(await skus({ maxPriceCents: 0 }), [])
  assert.deepEqual(await skus({ q: 'BM-DRAFT' }), [])
  const featured = await request('/products/featured')
  assert.equal(featured.meta.pagination.total, 4)
  assert.ok(
    featured.data.every(
      (item) => item.isFeatured && item.publishedAt && Array.isArray(item.images) && item.category.name,
    ),
  )
  assert.equal(featured.data[0].rating, 5)
  assert.equal((await request('/products/featured?filters[isFeatured][$eq]=false')).data.length, 0)
  await request('/products/featured?status=draft', { status: 403 })
  await request('/products?status=draft', { status: 403 })
  await request('/products/' + draft.documentId + '?status=draft', { status: 403 })
  for (const query of [
    'page=0',
    'pageSize=101',
    'minPriceCents=1.2',
    'minPriceCents=50&maxPriceCents=5',
    'minRating=6',
    'isFeatured=no',
    'q[x]=abc',
  ]) {
    await request('/products?' + query, { status: 400 })
  }
})
