const { createHash } = require('node:crypto')
const { errors } = require('@strapi/utils')
const { orderUID, receiptFields } = require('../order-access')

const productUID = 'api::product.product'

class StockChanged extends Error {}

function receipt(order) {
  const { documentId, createdAt } = order
  const result = { documentId, createdAt }
  for (const field of receiptFields) result[field] = order[field]
  return result
}

function conflict(code, message, details = {}) {
  return { message, conflict: { code, ...details } }
}

function pageNumber(value, fallback, max) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value) > max) {
    throw new errors.ValidationError('Проверьте номер и размер страницы')
  }
  return Number(value)
}

async function reserve(products, line) {
  const { documentId, sku, quantity, priceCents, stock } = line
  // Only deduct from the published version that was just priced.
  const sold = await products.updateMany({
    where: { documentId, sku, priceCents, stock, publishedAt: { $notNull: true } },
    data: { stock: stock - quantity },
  })
  if (sold.count !== 1) throw new StockChanged()

  // Keep the draft in sync without publishing the editor's other changes.
  const draft = await products.findOne({
    where: { documentId, publishedAt: null },
    select: ['id', 'stock'],
  })
  if (draft && draft.stock > 0) {
    const updated = await products.updateMany({
      where: { id: draft.id, stock: draft.stock },
      data: { stock: Math.max(0, draft.stock - quantity) },
    })
    if (updated.count !== 1) throw new StockChanged()
  }
}

module.exports = ({ strapi }) => ({
  async history(buyer, { page, pageSize }) {
    const current = pageNumber(page, 1, 1000000)
    const limit = pageNumber(pageSize, 25, 100)
    const orders = strapi.documents(orderUID)
    const filters = { owner: { id: buyer.id } }
    const [rows, total] = await Promise.all([
      orders.findMany({
        filters,
        sort: ['createdAt:desc', 'id:desc'],
        start: (current - 1) * limit,
        limit,
      }),
      orders.count({ filters }),
    ])
    return {
      data: rows.map(receipt),
      meta: { pagination: { page: current, pageSize: limit, pageCount: Math.ceil(total / limit), total } },
    }
  },

  async detail(buyer, documentId) {
    const order = await strapi.documents(orderUID).findFirst({
      filters: { documentId, owner: { id: buyer.id } },
    })
    return order && receipt(order)
  },

  async place(buyer, body, key) {
    if (!/^[a-zA-Z0-9._:-]{1,128}$/.test(key)) {
      throw new errors.ValidationError('Укажите Idempotency-Key')
    }
    const address = typeof body?.address === 'string' ? body.address.trim() : ''
    if (!address || address.length > 500) throw new errors.ValidationError('Проверьте адрес доставки')
    const quoteId = body.quoteId
    if (typeof quoteId !== 'string' || !/^[0-9a-f]{64}$/.test(quoteId)) {
      throw new errors.ValidationError('Сначала подтвердите расчёт корзины')
    }
    const cart = strapi.service('api::cart.cart')
    const parsed = cart.readCart(body)
    const requestKey = buyer.id + ':' + key
    const entries = [...parsed.lines].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    const requestHash = createHash('sha256')
      .update(JSON.stringify([entries, parsed.code, quoteId, address]))
      .digest('hex')

    try {
      return await strapi.db.transaction(async () => {
        const orders = strapi.documents(orderUID)
        const previous = await orders.findFirst({ filters: { requestKey } })
        if (previous) {
          if (previous.requestHash !== requestHash) {
            return conflict('KEY_REUSED', 'Этот ключ уже использован для другого заказа')
          }
          return { order: receipt(previous), replayed: true }
        }
        const quote = await cart.price(parsed)
        if (quote.issues) {
          return conflict('UNAVAILABLE_ITEMS', 'Проверьте наличие товаров', { issues: quote.issues })
        }
        if (quoteId !== quote.quoteId) {
          return conflict('QUOTE_CHANGED', 'Подтвердите обновлённую сумму', { quote })
        }
        const products = strapi.db.query(productUID)
        for (const line of quote.items) await reserve(products, line)
        const { promoCode, subtotalCents, taxCents, discountCents, totalCents } = quote
        const items = quote.items.map(({ sku, name, priceCents, quantity, lineTotalCents }) => ({
          sku,
          name,
          priceCents,
          quantity,
          lineTotalCents,
        }))
        const order = await orders.create({
          data: {
            owner: buyer.id,
            requestKey,
            requestHash,
            address,
            items,
            promoCode,
            subtotalCents,
            taxCents,
            discountCents,
            totalCents,
          },
        })
        return { order: receipt(order), replayed: false }
      })
    } catch (error) {
      // Throw inside the transaction so earlier deductions roll back as well.
      if (error instanceof StockChanged) return conflict('STOCK_CHANGED', 'Обновите расчёт корзины')
      throw error
    }
  },
})
