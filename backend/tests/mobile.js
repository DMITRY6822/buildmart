const test = require('node:test')
const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { createServer } = require('node:http')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { chromium } = require('playwright-core')
const seed = require('../scripts/seed')
const testApp = require('./test-app')

// Use a real loopback origin for CORS and cookies. Both ports and the DB
// are isolated from the developer's running store.
async function startStorefront(t) {
  const root = path.resolve(__dirname, '../../storefront')
  const types = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    woff2: 'font/woff2',
    svg: 'image/svg+xml',
    jpg: 'image/jpeg',
  }
  const server = createServer(async (req, res) => {
    const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1)
    if (!/^(?:(?:css|js|fonts|images)\/)?[a-zA-Z0-9_-]+\.(?:html|css|js|woff2|svg|jpg)$/.test(name)) {
      return res.writeHead(404).end()
    }
    try {
      const file = await readFile(path.join(root, name))
      res.setHeader('Content-Type', types[name.split('.').pop()])
      res.end(file)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}

async function shipOrder(app, adminRequest, documentId) {
  const manager = await app.service('admin::role').findOne({ code: 'buildmart-order-manager' })
  const login = { email: 'manager@example.test', password: randomUUID() }
  await app.service('admin::user').create({
    ...login,
    firstname: 'Test',
    lastname: 'Manager',
    isActive: true,
    roles: [manager.id],
  })
  const { data } = await adminRequest('/admin/login', { method: 'POST', body: login })
  await adminRequest('/content-manager/collection-types/api::order.order/' + documentId, {
    method: 'PUT',
    token: data.accessToken,
    body: { orderStatus: 'shipped' },
  })
}

test('mobile checkout, order history, manager update and sign-out', async (t) => {
  const shop = await startStorefront(t)
  process.env.STOREFRONT_ORIGIN = shop
  const { app, adminRequest } = await testApp(t)
  const accounts = []
  await seed(app, (account) => accounts.push(account))
  const buyer = accounts.find((account) => account.email === 'demo-buyer@example.test')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const checkWidth = async () => {
    assert.ok(
      await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth),
    )
  }
  const api = 'http://127.0.0.1:' + app.server.httpServer.address().port
  await page.route(shop + '/js/api.js', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()).replace('http://127.0.0.1:1337', api) })
  })
  await page.goto(shop + '/catalog.html')
  for (const id of [5, 2]) await page.locator('.card button[data-id="' + id + '"]').tap()
  await page.locator('.cart-link').tap()
  await page.locator('#code').fill('SAVE10')
  await page.locator('#promo button').tap()
  await page.locator('#totals h2 span:text-is("$132.17")').waitFor()
  await checkWidth()
  await page.locator('#checkout').tap()
  await page.locator('#account-dialog input[name=email]').fill(buyer.email)
  await page.locator('#account-dialog input[name=password]').fill(buyer.password)
  await page.locator('#account-dialog button.primary').tap()
  await page.locator('#address').fill('12 Example St')
  await page.locator('#place-order').tap()
  await page.locator('#confirmation').waitFor()
  assert.equal(await page.locator('#order-total').innerText(), '$132.17')
  assert.equal(await page.locator('#badge').textContent(), '0')
  const id = (await page.locator('#order-number').innerText()).slice(1)
  await page.locator('#confirmation a[href="orders.html"]').tap()
  await page.locator('.purchase[open]').waitFor()
  assert.ok((await page.locator('#history').innerText()).includes(id))
  await shipOrder(app, adminRequest, id)
  const products = app.documents('api::product.product')
  const paint = await products.findFirst({ status: 'published', filters: { sku: 'BM-005' } })
  assert.equal(paint.stock, 49)
  await products.update({ documentId: paint.documentId, status: 'published', data: { priceCents: 5000 } })
  await page.locator('#refresh-orders').tap()
  await page.locator('.status:text-is("Shipped")').waitFor()
  assert.ok((await page.locator('#history').innerText()).includes('$45.99'))
  await checkWidth()
  await page.locator('#account').tap()
  await page.getByRole('button', { name: 'Sign out' }).tap()
  await page.locator('#history-state button:text-is("Sign in")').waitFor()
  assert.equal(await page.locator('#history').innerText(), '')
  assert.deepEqual(errors, [])
})
