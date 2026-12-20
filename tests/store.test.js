import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateCart, isValidPromo, selectProducts, setQuantity } from '../storefront/js/shop.js'
import { products as catalog } from '../storefront/js/products.js'
import { existsSync } from 'node:fs'

const products = [
  { id: 1, name: 'Пила', price: 250, rating: 4.5 },
  { id: 2, name: 'Дрель', price: 450, rating: 4.8 },
  { id: 3, name: 'Щётка', price: 50, rating: 4.1 },
]

test('Сортировка сохраняет исходный порядок в каталоге', () => {
  const ids = (sort) => selectProducts(products, { sort }).map((item) => item.id)
  assert.deepEqual(ids('name-asc'), [2, 1, 3])
  assert.deepEqual(ids('name-desc'), [3, 1, 2])
  assert.deepEqual(ids('price-asc'), [3, 1, 2])
  assert.deepEqual(ids('price-desc'), [2, 1, 3])
  assert.deepEqual(ids(''), [1, 2, 3])
})

test('Цена и рейтинг учитываются вместе, включая границы диапазона', () => {
  const filters = { min: '50', max: '250', rating: '4.5' }
  assert.deepEqual(selectProducts(products, filters), [products[0]])
  assert.deepEqual(selectProducts(products, { max: '0' }), [])
  assert.deepEqual(selectProducts(products, { min: 400, max: 100 }), [])
})

test('Счётчик учитывает все единицы, скидка пересчитывается после удаления', () => {
  const items = {}
  setQuantity(items, 1, 2)
  setQuantity(items, 2, 1)
  const cart = calculateCart(products, items, 'SAVE10')
  assert.equal(cart.count, 3)
  assert.equal(cart.rows[0].total, 500)
  assert.equal(cart.subtotal, 950)
  assert.equal(cart.tax, 76)
  assert.equal(cart.discount, 102.6)
  assert.equal(cart.total, 923.4)
  setQuantity(items, 1, 0)
  assert.equal(calculateCart(products, items, 'SAVE10').total, 437.4)
  setQuantity(items, 2, 0)
  assert.deepEqual(items, {})
})

test('Пустой и ошибочный коды не дают скидку', () => {
  assert.equal(isValidPromo('  '), false)
  assert.equal(isValidPromo('SAVE20'), false)
  assert.equal(calculateCart(products, { 1: 1 }, 'SAVE20').total, 270)
})

test('Пример из макета и скидка на итоговую сумму', () => {
  const items = { 5: 1, 2: 1 }
  assert.equal(calculateCart(catalog, items).total, 146.86)
  assert.equal(calculateCart(catalog, items, ' save10 ').total, 132.17)
})

test('У каждого товара минимум три локальных изображения', () => {
  const storefront = new URL('../storefront/', import.meta.url)
  for (const product of catalog) {
    assert.ok(new Set(product.images).size >= 3)
    for (const path of product.images) assert.ok(existsSync(new URL(path, storefront)), path)
  }
})
