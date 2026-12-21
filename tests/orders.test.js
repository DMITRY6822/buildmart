import test from 'node:test'
import assert from 'node:assert/strict'
import { orderCard, orderHistory } from '../storefront/js/order-history.js'

const receipt = {
  documentId: 'original',
  createdAt: '2026-01-03T11:24:30.000Z',
  orderStatus: 'shipped',
  address: '12 Example St',
  promoCode: 'SAVE10',
  items: [
    { name: 'Paint', sku: 'BM-005', quantity: 1, priceCents: 4599, lineTotalCents: 4599 },
    { name: 'Wood', sku: 'BM-002', quantity: 1, priceCents: 8999, lineTotalCents: 8999 },
  ],
  subtotalCents: 13598,
  taxCents: 1088,
  discountCents: 1469,
  totalCents: 13217,
}

test('История запрашивается для текущего аккаунта, пустая страница допустима', async () => {
  const { signal } = new AbortController()
  const account = {
    async request(route, options) {
      assert.equal(route, 'orders/me?page=1&pageSize=5')
      assert.equal(options.signal, signal)
      return { data: [], meta: { pagination: { total: 0, pageCount: 0 } } }
    },
  }
  assert.deepEqual((await orderHistory(account, 1, signal)).data, [])
})

test('Заказ показывает исходные цены, скидку, адрес и актуальный статус без запросов к каталогу', (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected catalog request'))
  const card = orderCard(receipt, true)
  for (const field of [
    '#original',
    'BM-005',
    'Paint',
    '1 × $45.99',
    '1 × $89.99',
    '$135.98',
    '$10.88',
    'SAVE10',
    '−$14.69',
    '$132.17',
    '12 Example St',
    'Shipped',
  ]) {
    assert.ok(card.includes(field), field)
  }
  const changed = orderCard({ ...receipt, orderStatus: 'completed', promoCode: '', discountCents: 0 })
  assert.match(changed, /Completed/)
  assert.doesNotMatch(changed, /Shipped|SAVE10|−\$0\.00/)
})

test('Имена товаров и адрес отображаются как текст', () => {
  const attack = '<img src=x onerror="alert(1)">'
  const card = orderCard({
    ...receipt,
    address: attack,
    items: [{ ...receipt.items[0], name: attack, sku: attack }],
  })
  assert.doesNotMatch(card, /<img/)
  assert.equal(card.match(/&lt;img/g).length, 3)
})
