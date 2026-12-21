export const origin = globalThis.location?.origin || 'http://127.0.0.1:8130'

export async function api(route, { body, method, token, signal, idempotencyKey } = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  if (body) headers['Content-Type'] = 'application/json'
  const timeout = AbortSignal.timeout(12000)
  const response = await fetch(origin + '/api/' + route, {
    method: method || (body ? 'POST' : 'GET'),
    headers,
    body: JSON.stringify(body),
    credentials: body || token ? 'include' : 'omit',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) {
    const error = new Error('Request failed')
    error.status = response.status
    const payload = await response.json().catch(() => null)
    error.details = payload?.error?.details ?? payload
    throw error
  }
  return response.status === 204 ? null : response.json()
}

// Keep legacy numeric IDs for the original catalog. Other SKUs use their own namespace.
export function idFor(sku) {
  const n = Number(sku.slice(3))
  return Number.isSafeInteger(n) && n > 0 && sku === skuFor(n) ? n : 'sku:' + sku
}

export function skuFor(id) {
  if (typeof id === 'string' && id.startsWith('sku:')) return id.slice(4)
  if (!/^[1-9]\d*$/.test(String(id)) || !Number.isSafeInteger(Number(id))) return ''
  return 'BM-' + String(id).padStart(3, '0')
}

export function productFrom(row) {
  const images = (row.images || [])
    .map((file) => new URL(file.url ?? file, origin))
    .filter((url) => ['https:', 'http:'].includes(url.protocol))
    .map((url) => url.href)
  return {
    id: idFor(row.sku),
    sku: row.sku,
    documentId: row.id,
    name: row.title ?? row.name,
    category: row.category?.name ?? row.category ?? '',
    price: row.price ?? row.priceCents / 100,
    rating: row.rating ?? 0,
    stock: row.stock_quantity ?? row.stock,
    specs: row.specs || {},
    description: row.description || '',
    images: images.length ? images : ['images/logo.svg'],
  }
}

export async function listing(params, { featured = false, signal } = {}) {
  const query = new URLSearchParams(params)
  if (featured) query.set('featured', 'true')
  const { items, meta } = await api('products?' + query, { signal })
  return { products: items.map(productFrom), total: meta.total_items, pageCount: meta.total_pages }
}

export async function byIds(ids) {
  const products = []
  for (let i = 0; i < ids.length; i += 20) {
    const sku = ids
      .slice(i, i + 20)
      .map(skuFor)
      .join(',')
    products.push(...(await listing({ sku, limit: 20 })).products)
  }
  return products
}

export function labels(type) {
  return api(type)
}

export function escapeHtml(value) {
  const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return String(value).replace(/[&<>"']/g, (char) => replacements[char])
}

export function retry(container, action, message = 'Could not load products.') {
  const button = document.createElement('button')
  button.className = 'outline'
  button.textContent = 'Try again'
  button.onclick = action
  container.replaceChildren(message + ' ', button)
}
