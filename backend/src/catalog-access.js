const prefix = 'plugin::users-permissions.'
const models = ['product', 'category', 'tag'].map((name) => 'api::' + name + '.' + name)
const writes = new Set(
  models.flatMap((uid) => ['create', 'update', 'delete'].map((action) => uid + '.' + action)),
)

async function setupRoles({ strapi }) {
  const admin = strapi.service('admin::role')
  const code = 'buildmart-auditor'
  if (!(await admin.findOne({ code }))) {
    const auditor = await admin.create({
      code,
      name: 'BuildMart Auditor',
      description: 'Read catalog events only',
    })
    await admin.assignPermissions(auditor.id, [
      {
        action: 'plugin::content-manager.explorer.read',
        subject: 'api::catalog-event.catalog-event',
        properties: { fields: ['operation', 'model', 'target', 'actor', 'createdAt'] },
        conditions: [],
      },
    ])
  }
  const roles = strapi.db.query(prefix + 'role')
  const permissions = strapi.db.query(prefix + 'permission')
  if (!(await roles.findOne({ where: { type: 'editor' } }))) {
    await roles.create({
      data: { name: 'Catalog Editor', type: 'editor', description: 'Manage the BuildMart catalog' },
    })
  }
  const store = strapi.store({ type: 'plugin', name: 'users-permissions' })
  const settings = await store.get({ key: 'advanced' })
  if (settings.default_role !== 'authenticated') {
    await store.set({ key: 'advanced', value: { ...settings, default_role: 'authenticated' } })
  }

  for (const role of await roles.findMany({ populate: ['permissions'] })) {
    if (!['public', 'authenticated', 'editor'].includes(role.type)) continue
    const required = new Set(models.flatMap((uid) => [uid + '.find', uid + '.findOne']))
    if (role.type === 'authenticated') {
      for (const action of ['create', 'mine', 'findOne']) required.add('api::order.order.' + action)
    }
    if (role.type === 'editor') for (const action of writes) required.add(action)
    if (role.type !== 'public') {
      required.add(prefix + 'user.me')
      required.add(prefix + 'auth.logout')
    }
    for (const permission of role.permissions) {
      if (required.delete(permission.action)) continue
      if (writes.has(permission.action)) {
        await permissions.delete({ where: { id: permission.id } })
      }
    }
    for (const action of required) await permissions.create({ data: { action, role: role.id } })
  }
}

function auditCatalog(strapi) {
  return async ({ uid, action, params }, next) => {
    const result = await next()
    if (!models.includes(uid)) return result
    const publishing =
      uid === 'api::product.product' &&
      (action === 'publish' || (['create', 'update'].includes(action) && params.status === 'published'))
    if ((!publishing && action !== 'delete') || !result || result.entries?.length === 0) return result
    const ctx = strapi.requestContext.get()
    const user = ctx?.state.user
    await strapi.db.query('api::catalog-event.catalog-event').create({
      data: {
        operation: publishing ? 'publish' : 'delete',
        model: uid,
        target: result.documentId ?? params.documentId,
        actor: user ? (ctx.state.route?.info?.type || 'user') + ':' + user.id : 'system',
      },
    })
    return result
  }
}

module.exports = { setupRoles, auditCatalog }
