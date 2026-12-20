// Register the fixed path before the core /products/:id route.
module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/products/featured',
      handler: 'product.featured',
      config: {
        auth: { scope: ['api::product.product.find'] },
      },
    },
  ],
}
