module.exports = ({ strapi }) => ({
  async quote(ctx) {
    ctx.set('Cache-Control', 'no-store')
    const result = await strapi.service('api::cart.cart').quote(ctx.request.body)
    if (result.issues) {
      return ctx.conflict('Проверьте наличие товаров', {
        code: 'UNAVAILABLE_ITEMS',
        issues: result.issues,
      })
    }
    ctx.body = { data: result }
  },
})
