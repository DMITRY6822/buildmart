const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const path = require('node:path')

let app
let directory

before(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'buildmart-'))
  process.env.DATABASE_FILENAME = path.join(directory, 'test.db')
  const { createStrapi } = require('@strapi/strapi')
  app = createStrapi()
  await app.load()
})

after(async () => {
  await app?.destroy()
  if (directory) await rm(directory, { recursive: true, force: true })
})

test('product draft, publication, relations and stable unique links', async () => {
  const products = app.documents('api::product.product')
  const category = await app.documents('api::category.category').create({
    data: { name: 'Coatings', slug: 'coatings' },
  })
  const tags = []
  for (const slug of ['exterior', 'satin']) {
    const tag = await app.documents('api::tag.tag').create({ data: { name: slug, slug } })
    tags.push(tag.documentId)
  }
  const images = []
  for (const hash of ['paint-front', 'paint-side']) {
    const file = await app.db.query('plugin::upload.file').create({
      data: {
        hash,
        name: hash + '.jpg',
        mime: 'image/jpeg',
        size: 10,
        url: '/uploads/' + hash + '.jpg',
        provider: 'local',
        folderPath: '/',
      },
    })
    images.push(file.id)
  }
  const data = {
    images,
    sku: 'BM-005',
    name: 'Exterior Paint Set',
    category: category.documentId,
    tags,
    priceCents: 4599,
    rating: 3.5,
    description: 'Exterior grade',
    specs: { Volume: '5 gallons' },
    isFeatured: true,
  }
  const draft = await products.create({ data: { ...data } })
  const { documentId } = draft
  assert.equal(draft.slug, 'exterior-paint-set')
  assert.equal(draft.stock, 0)
  assert.equal(await products.findOne({ documentId, status: 'published' }), null)
  await assert.rejects(products.create({ data: { ...data } }), /артикулом/)
  const copy = await products.create({ data: { ...data, sku: 'BM-007' } })
  assert.equal(copy.slug, 'exterior-paint-set-2')
  await assert.rejects(products.update({ documentId, data: { sku: copy.sku } }), /артикулом/)
  await products.publish({ documentId })
  const read = () =>
    products.findOne({
      documentId,
      status: 'published',
      populate: ['category', 'tags', 'images'],
    })
  const published = await read()
  assert.equal(published.category.documentId, category.documentId)
  assert.deepEqual(published.tags.map((tag) => tag.documentId).sort(), tags.sort())
  assert.deepEqual(published.specs, data.specs)
  assert.equal(published.rating, 3.5)
  assert.equal(published.isFeatured, true)
  assert.deepEqual(
    published.images.map((image) => image.id),
    images,
  )
  await products.update({ documentId, data: { priceCents: 4999, stock: 12 } })
  assert.equal((await read()).priceCents, 4599)
  await products.publish({ documentId })
  const updated = await read()
  assert.equal(updated.priceCents, 4999)
  assert.equal(updated.stock, 12)
  assert.equal(updated.slug, draft.slug)
})

test('concurrent drafts reserve distinct slugs and reject duplicate SKUs', async () => {
  const create = (sku) =>
    app.documents('api::product.product').create({
      data: { sku, name: 'Краска' },
    })
  const drafts = await Promise.all(['A', 'B'].map(create))
  assert.deepEqual(drafts.map((draft) => draft.slug).sort(), ['kraska', 'kraska-2'])
  const attempts = await Promise.allSettled(['C', 'C'].map(create))
  assert.deepEqual(attempts.map((attempt) => attempt.status).sort(), ['fulfilled', 'rejected'])
  assert.match(attempts.find((attempt) => attempt.status === 'rejected').reason.message, /артикулом/)
})

test('invalid products cannot be published', async () => {
  const products = app.documents('api::product.product')
  const category = await app.documents('api::category.category').create({
    data: { name: 'Materials', slug: 'materials' },
  })
  const data = { name: 'Cement', sku: 'BM-001', category: category.documentId, priceCents: 2499 }
  for (const [field, value] of [
    ['priceCents', -1],
    ['priceCents', 1.5],
    ['stock', -1],
    ['rating', 5.1],
    ['rating', -1],
    ['category', null],
    ['sku', null],
    ['name', null],
  ]) {
    await assert.rejects(
      products.create({ status: 'published', data: { ...data, [field]: value } }),
      (error) =>
        error.name === 'ValidationError' && error.details.errors.some((item) => item.path[0] === field),
      field,
    )
  }
})

for (const type of ['category', 'tag']) {
  test(type + ' validates fields and supports CRUD with unique slugs', async () => {
    const records = app.documents('api::' + type + '.' + type)
    const paint = { name: 'Paint & Coatings', slug: 'paint-coatings' }
    const wood = { name: 'Wood & Lumber', slug: 'wood-lumber' }
    const invalid = (field) => (error) =>
      error.name === 'ValidationError' && error.details.errors.some((item) => item.path[0] === field)

    await assert.rejects(records.create({ data: { slug: paint.slug } }), invalid('name'))
    await assert.rejects(records.create({ data: { name: paint.name } }), invalid('slug'))
    const { documentId } = await records.create({ data: paint })
    await records.create({ data: wood })
    assert.equal((await records.findOne({ documentId })).name, paint.name)
    await assert.rejects(records.create({ data: paint }), invalid('slug'))
    await assert.rejects(records.update({ documentId, data: { slug: wood.slug } }), invalid('slug'))
    await records.update({ documentId, data: { name: 'Paint' } })
    const updated = await records.findOne({ documentId })
    assert.equal(updated.name, 'Paint')
    assert.equal(updated.slug, paint.slug)
    await records.delete({ documentId })
    assert.equal(await records.findOne({ documentId }), null)
    assert.equal(await records.count({ filters: { slug: wood.slug } }), 1)
  })
}
