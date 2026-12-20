const orderUID = 'api::order.order'
const receiptFields = [
  'orderStatus',
  'address',
  'items',
  'promoCode',
  'subtotalCents',
  'taxCents',
  'discountCents',
  'totalCents',
]

function permission(action, fields) {
  return {
    action: 'plugin::content-manager.explorer.' + action,
    subject: orderUID,
    properties: { fields },
    conditions: [],
  }
}

function removeRequestFields(order) {
  if (!order || typeof order !== 'object') return
  delete order.requestKey
  delete order.requestHash
}

// Strapi excludes invisible attributes from field-level admin permissions.
// Keep checkout's retry metadata out of both admin input and output.
function protectRequestFields(strapi) {
  return async ({ uid, params }, next) => {
    if (uid !== orderUID || strapi.requestContext.get()?.state.route?.info?.type !== 'admin') {
      return next()
    }
    removeRequestFields(params.data)
    const result = await next()
    if (Array.isArray(result)) result.forEach(removeRequestFields)
    else removeRequestFields(result)
    return result
  }
}

async function setupOrderList(strapi) {
  const types = strapi.plugin('content-manager').service('content-types')
  const model = types.findContentType(orderUID)
  const config = await types.findConfiguration(model)
  // Older databases lose both hidden request fields from the default list.
  // Preserve custom layouts chosen by the administrator.
  const columns = config.layouts.list.join(',')
  if (!['id,owner', 'id,owner,address,orderStatus'].includes(columns)) return
  config.layouts.list = ['documentId', 'createdAt', 'orderStatus', 'totalCents', 'address']
  config.settings.mainField = 'documentId'
  config.settings.defaultSortBy = 'createdAt'
  config.settings.defaultSortOrder = 'DESC'
  await types.updateConfiguration(model, config)
}

async function setupOrderManager({ strapi }) {
  const roles = strapi.service('admin::role')
  // Strapi grants built-in editorial roles access to all collections on first boot.
  for (const code of ['strapi-editor', 'strapi-author']) {
    const role = await roles.findOne({ code }, ['permissions'])
    if (!role) continue
    const retained = role.permissions.filter((p) => p.subject !== orderUID)
    if (retained.length !== role.permissions.length) await roles.assignPermissions(role.id, retained)
  }

  const code = 'buildmart-order-manager'
  if (await roles.findOne({ code })) return
  await setupOrderList(strapi)
  const manager = await roles.create({
    code,
    name: 'BuildMart Order Manager',
    description: 'Read orders and update their status',
  })
  await roles.assignPermissions(manager.id, [
    permission('read', receiptFields),
    permission('update', ['orderStatus']),
  ])
}

module.exports = { orderUID, receiptFields, setupOrderManager, protectRequestFields }
