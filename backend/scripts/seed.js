const { randomBytes } = require('node:crypto')
const { stat } = require('node:fs/promises')
const path = require('node:path')
const slugify = require('@sindresorhus/slugify')

const skuFor = (id) => 'BM-' + String(id).padStart(3, '0')

async function label(app, type, name) {
  const records = app.documents('api::' + type + '.' + type)
  const slug = slugify(name)
  const existing = await records.findFirst({ filters: { slug } })
  const record = existing ?? (await records.create({ data: { name, slug } }))
  return record.documentId
}

async function image(app, relative) {
  const name = 'buildmart-' + path.basename(relative)
  const existing = await app.db.query('plugin::upload.file').findOne({ where: { name } })
  if (existing) return existing.id
  const filepath = path.resolve(__dirname, '../../storefront', relative)
  const { size } = await stat(filepath)
  const [file] = await app
    .plugin('upload')
    .service('upload')
    .upload({
      data: { fileInfo: { name } },
      files: { filepath, originalFilename: name, mimetype: 'image/jpeg', size },
    })
  return file.id
}

async function demoUser(app, username, type, onCreate) {
  const email = username + '@example.test'
  const role = await app.db.query('plugin::users-permissions.role').findOne({ where: { type } })
  if (!role) throw new Error('Missing role: ' + type + '. Check the Strapi role setup.')
  const existing = await app.db.query('plugin::users-permissions.user').findOne({
    where: { $or: [{ email }, { username }] },
    populate: ['role'],
  })
  if (existing) {
    if (existing.email !== email || existing.username !== username || existing.role?.type !== type) {
      throw new Error('Demo account conflict: ' + username)
    }
    return
  }
  const password = randomBytes(18).toString('base64url')
  await app.plugin('users-permissions').service('user').add({
    email,
    username,
    password,
    provider: 'local',
    confirmed: true,
    blocked: false,
    role: role.id,
  })
  onCreate({ email, password })
}

async function seed(app, onCreate) {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo import is disabled in production')
  const { products } = await import('../../storefront/js/products.js')
  const records = app.documents('api::product.product')
  const hasProduct = (sku) => records.findFirst({ filters: { sku } })
  const featured = await label(app, 'tag', 'Bestseller')
  const standard = await label(app, 'tag', 'Building supplies')
  for (const item of products) {
    const sku = skuFor(item.id)
    if (await hasProduct(sku)) continue
    const category = await label(app, 'category', item.category)
    const images = []
    for (const relative of item.images) images.push(await image(app, relative))
    const isFeatured = item.rating >= 4.5
    await records.create({
      status: 'published',
      data: {
        sku,
        name: item.name,
        category,
        images,
        isFeatured,
        tags: isFeatured ? [standard, featured] : [standard],
        priceCents: Math.round(item.price * 100),
        stock: 50,
        rating: item.rating,
        description: item.description,
        specs: item.specs,
      },
    })
  }
  if (!(await hasProduct('BM-DRAFT'))) {
    await records.create({
      status: 'draft',
      data: {
        sku: 'BM-DRAFT',
        name: 'Sample Primer',
        priceCents: 1999,
        category: await label(app, 'category', 'Paint & Coatings'),
      },
    })
  }
  await demoUser(app, 'demo-buyer', 'authenticated', onCreate)
  await demoUser(app, 'demo-editor', 'editor', onCreate)
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo import is disabled in production')
  const app = require('@strapi/strapi').createStrapi()
  try {
    await app.load()
    await seed(app, ({ email, password }) => console.log('New demo login (save locally):', email, password))
    console.log('BuildMart demo import complete. Existing entries were preserved.')
  } finally {
    await app.destroy()
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })

module.exports = seed
