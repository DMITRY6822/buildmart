module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/cart/quote',
      handler: 'cart.quote',
      config: { auth: false },
    },
  ],
}
