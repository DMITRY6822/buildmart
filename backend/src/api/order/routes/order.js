module.exports = {
  routes: [
    { method: 'POST', path: '/orders', handler: 'order.create' },
    { method: 'GET', path: '/orders/me', handler: 'order.mine' },
    { method: 'GET', path: '/orders/:documentId', handler: 'order.findOne' },
  ],
}
