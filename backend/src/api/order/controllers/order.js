module.exports = ({ strapi }) => ({
  async create(ctx) {
    const buyer = ctx.state.user
    if (!buyer) return ctx.unauthorized()
    if (buyer.role?.type !== 'authenticated') return ctx.forbidden()
    ctx.set('Cache-Control', 'no-store')
    const result = await strapi
      .service('api::order.order')
      .place(buyer, ctx.request.body, ctx.get('Idempotency-Key'))
    if (result.conflict) return ctx.conflict(result.message, result.conflict)
    ctx.status = result.replayed ? 200 : 201
    ctx.body = { data: result.order, meta: { replayed: result.replayed } }
  },
})
