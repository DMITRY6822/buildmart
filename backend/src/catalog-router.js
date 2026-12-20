const { factories } = require('@strapi/strapi')

const access = { policies: ['global::catalog-access'] }
module.exports = (uid) =>
  factories.createCoreRouter(uid, {
    config: {
      find: access,
      findOne: access,
      create: access,
      update: access,
      delete: access,
    },
  })
