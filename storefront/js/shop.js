export function selectProducts(products, filters) {
  const { min, max, rating, sort, category, query } = filters
  const search = (query || '').trim().toLowerCase()
  const result = products.filter(
    (product) =>
      (!min || product.price >= Number(min)) &&
      (max === '' || max == null || product.price <= Number(max)) &&
      (!rating || product.rating >= Number(rating)) &&
      (!category || product.category === category) &&
      [product.name, product.category].join(' ').toLowerCase().includes(search),
  )

  const comparisons = {
    'name-asc': (a, b) => a.name.localeCompare(b.name, 'ru'),
    'name-desc': (a, b) => b.name.localeCompare(a.name, 'ru'),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
  }
  if (Object.hasOwn(comparisons, sort)) result.sort(comparisons[sort])
  return result
}

export function setQuantity(items, id, quantity) {
  if (quantity > 0) items[id] = quantity
  else delete items[id]
}

export function isValidPromo(value) {
  return value.trim().toUpperCase() === 'SAVE10'
}

export function calculateCart(products, items, promo = '') {
  const rows = products
    .filter((product) => items[product.id])
    .map((product) => {
      const quantity = items[product.id]
      const amount = Math.round(product.price * 100) * quantity
      return { product, quantity, total: amount / 100 }
    })
  const count = rows.reduce((sum, row) => sum + row.quantity, 0)
  const subtotal = rows.reduce((sum, row) => sum + Math.round(row.total * 100), 0)
  const tax = Math.round(subtotal * 0.08)
  const discount = isValidPromo(promo) ? Math.round((subtotal + tax) / 10) : 0
  return {
    rows,
    count,
    subtotal: subtotal / 100,
    tax: tax / 100,
    discount: discount / 100,
    total: (subtotal + tax - discount) / 100,
  }
}
