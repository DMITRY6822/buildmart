const productIdentity = require('./api/product/product-identity')
const { setupOrderManager, protectRequestFields } = require('./api/order/order-access')
const { setupRoles, auditCatalog } = require('./catalog-access')

module.exports = {
  register({ strapi }) {
    strapi.documents.use(productIdentity(strapi))
    strapi.documents.use(protectRequestFields(strapi))
    strapi.documents.use(auditCatalog(strapi))
  },
  async bootstrap(context) {
    await setupRoles(context)
    await setupOrderManager(context)
  },
}
