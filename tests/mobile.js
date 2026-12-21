import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.error(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url())
  })
  await page.goto('http://127.0.0.1:8130/catalog.html')
  await page.locator('.card a.photo').first().click()
  await page.locator('#add').click()
  await page.locator('#account-dialog .mode').click()
  await page.fill('input[name=username]', 'Buyer')
  await page.fill('input[name=email]', randomUUID() + '@example.com')
  await page.fill('input[name=password]', randomUUID())
  await page.locator('#account-dialog button.primary').click()
  await page.locator('#badge').waitFor()
  await page.locator('.cart-link').click()
  await page.fill('#code', 'SAVE10')
  await page.locator('#promo button').click()
  await page.locator('#totals .success').waitFor()
  await page.reload()
  await page.locator('#totals .success').waitFor()
  await page.click('#checkout')
  await page.fill('#address', 'Test street')
  await page.click('#place-order')
  await page.locator('#confirmation').waitFor()
  const total = await page.textContent('#order-total')
  await page.locator('#confirmation a[href="orders.html"]').click()
  await page.locator('.purchase-total').waitFor()
  assert.equal(await page.textContent('.purchase-total'), total)
  console.log('Mobile checkout and order history passed')
} finally {
  await browser.close()
}
