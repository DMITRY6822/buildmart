const { errors } = require('@strapi/utils')

function invalid(message, code = 'INVALID_CART') {
  throw new errors.ValidationError(message, { code })
}

function readCart(body) {
  const { items, promoCode = '' } = body ?? {}
  if (!Array.isArray(items) || items.length < 1 || items.length > 100) {
    invalid('В корзине должно быть от 1 до 100 позиций')
  }
  const lines = new Map()
  for (const item of items) {
    const { sku, quantity } = item ?? {}
    if (typeof sku !== 'string' || !sku.trim() || sku.length > 255) invalid('Проверьте артикул')
    const key = sku.trim()
    if (lines.has(key)) invalid('Артикул повторяется')
    if (!Number.isSafeInteger(quantity) || quantity <= 0)
      invalid('Количество должно быть целым и положительным')
    lines.set(key, quantity)
  }
  if (typeof promoCode !== 'string' || promoCode.length > 24) invalid('Неверный промокод', 'INVALID_PROMO')
  const code = promoCode.trim().toUpperCase()
  if (code && code !== 'SAVE10') invalid('Неверный промокод', 'INVALID_PROMO')
  return { lines, code }
}

// Quotes are read-only. Checkout must recheck the published prices and stock.
module.exports = ({ strapi }) => ({
  async quote(body) {
    const { lines, code } = readCart(body)
    const products = await strapi.documents('api::product.product').findMany({
      status: 'published',
      filters: { sku: { $in: [...lines.keys()] } },
      fields: ['sku', 'name', 'priceCents', 'stock'],
      populate: { category: { fields: ['name'] }, images: { fields: ['url'] } },
    })
    const catalog = new Map(products.map((product) => [product.sku, product]))
    const items = []
    const issues = []
    let subtotalCents = 0
    for (const [sku, quantity] of lines) {
      const product = catalog.get(sku)
      if (!product || quantity > product.stock) {
        issues.push({ sku, available: product?.stock ?? 0 })
        continue
      }
      const lineTotalCents = product.priceCents * quantity
      subtotalCents += lineTotalCents
      if (!Number.isSafeInteger(subtotalCents) || !Number.isSafeInteger(subtotalCents * 8)) {
        invalid('Сумма корзины слишком велика')
      }
      items.push({
        sku,
        quantity,
        lineTotalCents,
        name: product.name,
        category: product.category?.name ?? '',
        imageUrl: product.images?.[0]?.url ?? null,
        priceCents: product.priceCents,
        stock: product.stock,
      })
    }
    if (issues.length) return { issues }
    const taxCents = Math.round((subtotalCents * 8) / 100)
    const discountCents = code ? Math.round((subtotalCents + taxCents) / 10) : 0
    return {
      items,
      promoCode: code,
      subtotalCents,
      taxCents,
      discountCents,
      totalCents: subtotalCents + taxCents - discountCents,
    }
  },
})
