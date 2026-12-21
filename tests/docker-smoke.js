import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const origin = 'http://127.0.0.1:8127'
const server = 'http://127.0.0.1:1337'
const api = server + '/api'
const cart = {
  items: [
    { sku: 'BM-005', quantity: 1 },
    { sku: 'BM-002', quantity: 1 },
  ],
  promoCode: 'SAVE10',
}

async function request(url, status, body, headers = {}) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    // The test replaces both servers between requests, so never reuse a stale socket.
    headers: { Connection: 'close', Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  assert.equal(response.status, status, url + ' returned ' + response.status)
  return response
}

async function checkShop(stock) {
  await request(origin + '/catalog.html', 200)
  await request(origin + '/js/api.js', 200)
  const admin = await request(server + '/admin', 200)
  assert.match(await admin.text(), /<script/)
  const products = await request(api + '/products', 200)
  assert.equal(products.headers.get('access-control-allow-origin'), origin)
  const { data } = await products.json()
  assert.equal(data.length, 6)
  for (const { sku } of cart.items) {
    const item = data.find((row) => row.sku === sku)
    assert.equal(item.stock, stock)
    const photo = await request(new URL(item.images[0].url, server), 200)
    assert.match(photo.headers.get('content-type'), /^image\//)
    await photo.arrayBuffer()
  }
}

// Only run on an isolated CI stack. Recreate containers while keeping their volumes.
assert.equal(process.env.GITHUB_ACTIONS, 'true')
const compose = (...args) =>
  execFileSync('docker', ['compose', '-f', 'compose.yaml', ...args], { encoding: 'utf8' })
await checkShop(50)
const accounts = compose('exec', '-T', 'backend', 'cat', '.tmp/demo-logins.txt')
const [identifier, password] = accounts
  .split('\n')
  .find((line) => line.startsWith('demo-buyer@'))
  .split(' ')
const login = await request(api + '/auth/local', 200, { identifier, password })
const { jwt } = await login.json()
assert.ok(jwt)
const headers = { Authorization: 'Bearer ' + jwt, 'Idempotency-Key': randomUUID() }
const quote = await request(api + '/cart/quote', 200, cart)
const { data } = await quote.json()
assert.equal(data.totalCents, 13217)
const body = { ...cart, address: '12 Example St', quoteId: data.quoteId }
const order = await request(api + '/orders', 201, body, headers)
const { data: receipt } = await order.json()
assert.ok(receipt.documentId)
assert.equal(receipt.totalCents, 13217)
compose('up', '-d', '--no-build', '--pull', 'never', '--force-recreate', '--wait', '--wait-timeout', '180')
await checkShop(49)
const history = await request(api + '/orders/me', 200, undefined, headers)
const { data: orders } = await history.json()
assert.equal(orders.length, 1)
assert.equal(orders[0].documentId, receipt.documentId)
const retry = await request(api + '/orders', 200, body, headers)
assert.equal((await retry.json()).meta.replayed, true)
await checkShop(49)
console.log('Catalog, admin, uploads, checkout, persistent login, stock and order history passed.')
