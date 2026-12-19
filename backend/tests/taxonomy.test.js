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
    assert.equal(await records.count(), 1)
  })
}
