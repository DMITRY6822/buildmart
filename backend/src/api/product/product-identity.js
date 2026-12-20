const slugify = require('@sindresorhus/slugify')
const { errors } = require('@strapi/utils')

const productUID = 'api::product.product'

// Query both versions. Strapi skips unique validation for drafts.
async function availableSlug(products, name) {
  const base = slugify(name).slice(0, 240) || 'product'
  let slug = base
  let suffix = 2
  while (await products.findOne({ where: { slug }, select: ['id'] })) {
    slug = base + '-' + suffix++
  }
  return slug
}

module.exports = (strapi) => async (context, next) => {
  const { uid, action, params } = context
  if (uid !== productUID || !['create', 'update', 'clone'].includes(action)) return next()

  // Keep the lookup and write in the same SQLite transaction.
  return strapi.db.transaction(async () => {
    await prepareIdentity(strapi.db.query(uid), action, params)
    return next()
  })
}

async function prepareIdentity(products, action, params) {
  const data = (params.data ??= {})
  const updating = action === 'update'
  if (action === 'clone' && !data.sku) {
    throw new errors.ValidationError('Укажите новый артикул для копии товара')
  }
  if (typeof data.sku === 'string') {
    data.sku = data.sku.trim()
    const where = { sku: data.sku }
    if (updating) where.documentId = { $ne: params.documentId }
    if (data.sku && (await products.findOne({ where, select: ['id'] }))) {
      throw new errors.ValidationError('Товар с таким артикулом уже существует')
    }
  }

  const current =
    action === 'create'
      ? null
      : await products.findOne({
          where: { documentId: params.documentId, publishedAt: null },
          select: ['name', 'slug'],
        })
  const name = data.name ?? current?.name
  if (updating && current?.slug) data.slug = current.slug
  else if (typeof name === 'string' && name.trim()) data.slug = await availableSlug(products, name)
}
