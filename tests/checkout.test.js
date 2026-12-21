import test from 'node:test'
import assert from 'node:assert/strict'
import { sendOrder } from '../storefront/js/checkout.js'
import { api } from '../storefront/js/api.js'

const quote = {
  quoteId: 'a'.repeat(64),
  items: [{ sku: 'BM-005', quantity: 1, priceCents: 4599, name: 'Paint' }],
  promoCode: 'SAVE10',
  totalCents: 4470,
}

test('Оформление отправляет только адрес, позиции, промокод и подтверждённый расчёт', async (t) => {
  const account = { user: { id: 1 }, request: (route, options) => api(route, { ...options, token: 'test' }) }
  const receipt = { documentId: 'order-1', totalCents: 4470 }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).pathname, '/api/orders')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Authorization, 'Bearer test')
    assert.ok(options.headers['Idempotency-Key'])
    assert.deepEqual(JSON.parse(options.body), {
      address: 'Example St',
      items: [{ sku: 'BM-005', quantity: 1 }],
      promoCode: 'SAVE10',
      quoteId: quote.quoteId,
    })
    return Response.json({ data: receipt }, { status: 201 })
  })
  assert.deepEqual(await sendOrder(account, quote, ' Example St '), receipt)
})

test('При сбое ключ сохраняется до подтверждения и не переходит к другому покупателю', async () => {
  const keys = []
  const account = {
    user: { id: 2 },
    async request(route, { idempotencyKey }) {
      keys.push(idempotencyKey)
      if (keys.length === 1) throw new TypeError('offline')
      if (keys.length === 2) return {}
      return { data: { documentId: 'confirmed', totalCents: 4470 } }
    },
  }
  await assert.rejects(sendOrder(account, quote, 'Example St'), /offline/)
  await assert.rejects(sendOrder(account, quote, 'Example St'), /Missing receipt/)
  await sendOrder({ ...account, user: { id: 3 } }, quote, 'Example St')
  await sendOrder(account, quote, 'Example St')
  await sendOrder(account, quote, 'Example St')
  assert.equal(keys[0], keys[1])
  assert.notEqual(keys[0], keys[2])
  assert.equal(keys[0], keys[3])
  assert.notEqual(keys[0], keys[4])
})

test('Новый расчёт требует отдельной отправки с новым quoteId', async () => {
  const fresh = { ...quote, quoteId: 'b'.repeat(64), totalCents: 4860 }
  const calls = []
  const account = {
    user: { id: 4 },
    async request(route, { body }) {
      calls.push(body.quoteId)
      if (body.quoteId === quote.quoteId) {
        throw Object.assign(new Error('Price changed'), {
          status: 409,
          details: { code: 'QUOTE_CHANGED', quote: fresh },
        })
      }
      return { data: { documentId: 'order-2', totalCents: fresh.totalCents } }
    },
  }
  await assert.rejects(sendOrder(account, quote, 'Example St'), { status: 409 })
  assert.deepEqual(calls, [quote.quoteId])
  assert.equal((await sendOrder(account, fresh, 'Example St')).totalCents, fresh.totalCents)
  assert.deepEqual(calls, [quote.quoteId, fresh.quoteId])
})
