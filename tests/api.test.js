import test from 'node:test'
import assert from 'node:assert/strict'
import { idFor, skuFor, productFrom, byIds, origin, escapeHtml } from '../storefront/js/api.js'

test('Старые числовые ссылки и произвольные артикулы однозначно соответствуют друг другу', () => {
  for (let id = 1; id <= 6; id++) {
    assert.equal(skuFor(String(id)), 'BM-00' + id)
    assert.equal(idFor(skuFor(id)), id)
  }
  for (const sku of ['C-20', 'X&1', '002', 'BM-2', 'BM-0100', 'sku:ABC']) {
    assert.equal(skuFor(idFor(sku)), sku)
  }
  for (const invalid of [null, '', '0', '-1', 'abc', '__proto__']) assert.equal(skuFor(invalid), '')
})

test('Цена, категория, пути изображений и вывод текста из API', () => {
  const row = productFrom({
    sku: 'BM-005',
    priceCents: 4599,
    category: { name: 'Paint' },
    images: [{ url: '/uploads/paint.jpg' }],
  })
  assert.equal(row.id, 5)
  assert.equal(row.price, 45.99)
  assert.equal(row.category, 'Paint')
  assert.deepEqual(row.images, [origin + '/uploads/paint.jpg'])
  assert.deepEqual(productFrom({ sku: 'ABC', priceCents: 89 }).images, ['images/logo.svg'])
  assert.equal(escapeHtml('"<b>&'), '&quot;&lt;b&gt;&amp;')
})

test('Позиции корзины загружаются по артикулам вне страницы каталога', async (t) => {
  const batches = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const params = new URL(url).searchParams
    const skus = Array.from(params)
      .filter(([key]) => key.startsWith('filters[sku][$in]'))
      .map(([, sku]) => sku)
    batches.push(skus)
    return Response.json({
      data: skus.map((sku) => ({ sku, priceCents: 89 })),
      meta: { pagination: { total: skus.length } },
    })
  })
  const ids = Array.from({ length: 21 }, (_, i) => i + 1)
  const rows = await byIds(ids)
  assert.deepEqual(
    rows.map((row) => row.id),
    ids,
  )
  assert.deepEqual(
    batches.map((batch) => batch.length),
    [20, 1],
  )
  assert.deepEqual(await byIds([]), [])
})
