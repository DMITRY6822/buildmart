const productIdentity = require('./api/product/product-identity')

module.exports = {
  register({ strapi }) {
    strapi.documents.use(productIdentity(strapi))
  },
}
