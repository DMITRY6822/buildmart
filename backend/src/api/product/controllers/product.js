const { factories } = require('@strapi/strapi')
const catalogQuery = require('../catalog-query')

function canRead(ctx) {
  const { status } = ctx.query
  return status === undefined || status === 'published' || ctx.state.user?.role?.type === 'editor'
}

module.exports = factories.createCoreController('api::product.product', () => ({
  find(ctx) {
    if (!canRead(ctx)) return ctx.forbidden()
    ctx.query = catalogQuery(ctx.query)
    return super.find(ctx)
  },
  findOne(ctx) {
    if (!canRead(ctx)) return ctx.forbidden()
    return super.findOne(ctx)
  },
  featured(ctx) {
    if (!canRead(ctx)) return ctx.forbidden()
    ctx.query = catalogQuery(ctx.query, true)
    return super.find(ctx)
  },
}))
