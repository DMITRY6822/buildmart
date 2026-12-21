// A lost response must not turn a retry into a second purchase.
// Keep only an opaque key in this tab, never a token or a delivery address.
const attempts = new Map()

function requestKey(scope) {
  if (!attempts.has(scope)) {
    let key
    try {
      key = sessionStorage.getItem(scope)
    } catch {
      // The in-memory key still protects retries while the page is open.
    }
    if (!key) {
      key = crypto.randomUUID()
      try {
        sessionStorage.setItem(scope, key)
      } catch {
        // Storage can be disabled.
      }
    }
    attempts.set(scope, key)
  }
  return attempts.get(scope)
}

export async function sendOrder(account, quote, address) {
  const { quoteId, items, promoCode } = quote
  const scope = 'buildmart_order_' + account.user.id + '_' + quoteId
  const { data } = await account.request('orders', {
    idempotencyKey: requestKey(scope),
    body: {
      items: items.map(({ sku, quantity }) => ({ sku, quantity })),
      promoCode,
      quoteId,
      address: address.trim(),
    },
  })
  if (!data?.documentId || !Number.isSafeInteger(data.totalCents)) throw new Error('Missing receipt')
  attempts.delete(scope)
  try {
    sessionStorage.removeItem(scope)
  } catch {
    // The order was confirmed even if browser storage is unavailable.
  }
  return data
}
