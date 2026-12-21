function buyerOnly(handler) {
  return async (ctx) => {
    ctx.set('Cache-Control', 'no-store')
    const buyer = ctx.state.user
    if (!buyer) return ctx.unauthorized()
    if (buyer.role?.type !== 'authenticated') return ctx.forbidden()
    return handler(ctx, buyer)
  }
}

module.exports = ({ strapi }) => ({
  mine: buyerOnly(async (ctx, buyer) => {
    ctx.body = await strapi.service('api::order.order').history(buyer, ctx.query)
  }),
  findOne: buyerOnly(async (ctx, buyer) => {
    const order = await strapi.service('api::order.order').detail(buyer, ctx.params.documentId)
    if (!order) return ctx.notFound()
    ctx.body = { data: order }
  }),
  create: buyerOnly(async (ctx, buyer) => {
    const result = await strapi
      .service('api::order.order')
      .place(buyer, ctx.request.body, ctx.get('Idempotency-Key'))
    if (result.conflict) return ctx.conflict(result.message, result.conflict)
    ctx.status = result.replayed ? 200 : 201
    ctx.body = { data: result.order, meta: { replayed: result.replayed } }
  }),
})
