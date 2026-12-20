const productIdentity = require('./api/product/product-identity')
const { setupRoles, auditCatalog } = require('./catalog-access')

module.exports = {
  register({ strapi }) {
    strapi.documents.use(productIdentity(strapi))
    strapi.documents.use(auditCatalog(strapi))
  },
  bootstrap: setupRoles,
}
