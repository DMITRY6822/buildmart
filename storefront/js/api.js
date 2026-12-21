export const origin = 'http://127.0.0.1:1337'

export async function api(route, { body, token, signal, idempotencyKey } = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  if (body) headers['Content-Type'] = 'application/json'
  const timeout = AbortSignal.timeout(12000)
  const response = await fetch(origin + '/api/' + route, {
    method: body ? 'POST' : 'GET',
    headers,
    body: JSON.stringify(body),
    credentials: body || token ? 'include' : 'omit',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) {
    const error = new Error('Request failed')
    error.status = response.status
    const payload = await response.json().catch(() => null)
    error.details = payload?.error?.details
    throw error
  }
  return response.json()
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
    .map((file) => new URL(file.url, origin))
    .filter((url) => ['https:', 'http:'].includes(url.protocol))
    .map((url) => url.href)
  return {
    id: idFor(row.sku),
    sku: row.sku,
    documentId: row.documentId,
    name: row.name,
    category: row.category?.name || '',
    price: row.priceCents / 100,
    rating: row.rating ?? 0,
    stock: row.stock,
    specs: row.specs || {},
    description: row.description || '',
    images: images.length ? images : ['images/logo.svg'],
  }
}

export async function listing(params, { featured = false, signal } = {}) {
  const route = featured ? 'products/featured' : 'products'
  const { data, meta } = await api(route + '?' + new URLSearchParams(params), { signal })
  return { products: data.map(productFrom), ...meta.pagination }
}

export async function byIds(ids) {
  const products = []
  for (let i = 0; i < ids.length; i += 20) {
    const params = { pageSize: 20 }
    ids.slice(i, i + 20).forEach((id, index) => {
      params['filters[sku][$in][' + index + ']'] = skuFor(id)
    })
    products.push(...(await listing(params)).products)
  }
  return products
}

export async function labels(type) {
  const all = []
  let page = 1
  while (true) {
    const { data, meta } = await api(
      type + '?sort=name:asc&pagination[pageSize]=100&pagination[page]=' + page,
    )
    all.push(...data)
    if (page >= meta.pagination.pageCount) return all
    page++
  }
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
