const { errors } = require('@strapi/utils')

function invalid(field) {
  throw new errors.ValidationError('Invalid catalog parameter: ' + field)
}

function number(value, field, min, max, integer = true) {
  if (value === undefined) return
  if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value)) invalid(field)
  const n = Number(value)
  if (n < min || n > max || (integer && !Number.isSafeInteger(n))) invalid(field)
  return n
}

function text(value, field) {
  if (value === undefined) return ''
  if (typeof value !== 'string' || value.length > 255) invalid(field)
  return value.trim()
}

// Translate storefront parameters before Strapi validates and sanitizes the full query.
module.exports = function catalogQuery(input, featured = false) {
  const { q, category, tag, isFeatured, minPriceCents, maxPriceCents, minRating, page, pageSize, ...query } =
    input
  const conditions = []
  if (query.filters !== undefined) conditions.push(query.filters)
  const search = text(q, 'q')
  if (search)
    conditions.push({
      $or: [
        { name: { $containsi: search } },
        { sku: { $containsi: search } },
        { category: { name: { $containsi: search } } },
      ],
    })
  const group = text(category, 'category')
  if (group) conditions.push({ category: { $or: [{ slug: group }, { name: group }] } })
  const label = text(tag, 'tag')
  if (label) conditions.push({ tags: { slug: label } })
  const min = number(minPriceCents, 'minPriceCents', 0, Number.MAX_SAFE_INTEGER)
  const max = number(maxPriceCents, 'maxPriceCents', 0, Number.MAX_SAFE_INTEGER)
  if (min > max) invalid('maxPriceCents')
  if (min !== undefined) conditions.push({ priceCents: { $gte: min } })
  if (max !== undefined) conditions.push({ priceCents: { $lte: max } })
  const rating = number(minRating, 'minRating', 0, 5, false)
  if (rating !== undefined) conditions.push({ rating: { $gte: rating } })
  if (isFeatured !== undefined) {
    if (!['true', 'false'].includes(isFeatured)) invalid('isFeatured')
    conditions.push({ isFeatured: isFeatured === 'true' })
  }
  if (featured) {
    query.status = 'published'
    conditions.push({ isFeatured: true })
  }
  if (conditions.length) query.filters = { $and: conditions }
  if (page !== undefined || pageSize !== undefined) {
    if (query.pagination !== undefined) invalid('pagination')
    query.pagination = {
      page: number(page, 'page', 1, 1000000) ?? 1,
      pageSize: number(pageSize, 'pageSize', 1, 100) ?? 25,
      withCount: true,
    }
  }
  query.populate ??= ['category', 'tags', 'images']
  query.sort ??= featured ? ['rating:desc', 'sku:asc'] : ['createdAt:asc', 'sku:asc']
  return query
}
