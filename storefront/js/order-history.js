import { escapeHtml as html } from './api.js'
import { icon } from './icons.js'

const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })
const prices = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = (cents) => prices.format(cents / 100)
const statuses = new Map([
  ['pending', 'Pending'],
  ['processing', 'Processing'],
  ['shipped', 'Shipped'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
])

export function orderHistory(account, page, signal) {
  const params = new URLSearchParams({ page, pageSize: 5 })
  return account.request('orders/me?' + params, { signal })
}

function itemRow(item) {
  return `<li>
    <span class="item-info"><b>${html(item.name)}</b><small>${html(item.sku)}</small></span>
    <span class="item-price">${html(item.quantity)} × ${money(item.priceCents)}</span>
    <strong>${money(item.lineTotalCents)}</strong>
  </li>`
}

// The receipt is a snapshot. Catalog names, prices and availability can change.
export function orderCard(order, open = false) {
  const { documentId, createdAt, orderStatus, items, promoCode, discountCents } = order
  const status = statuses.get(orderStatus) ?? 'Unknown'
  const total = money(order.totalCents)
  return `<details class="purchase" ${open ? 'open' : ''}>
    <summary>
      <span class="box-icon">${icon('box')}</span>
      <span class="purchase-id">
        <time datetime="${html(createdAt)}">${dates.format(new Date(createdAt))}</time>
        <small>Order #${html(documentId)}</small>
      </span>
      <span class="status" data-status="${status.toLowerCase()}">${status}</span>
      <strong class="purchase-total">${total}</strong>
      ${icon('down')}
    </summary>
    <section class="receipt">
      <ul>${items.map(itemRow).join('')}</ul>
      <section class="receipt-end">
        <section class="destination">
          ${icon('pin')}
          <h2>Delivery address</h2>
          <p>${html(order.address)}</p>
        </section>
        <dl>
          <dt>Subtotal</dt><dd>${money(order.subtotalCents)}</dd>
          <dt>Tax</dt><dd>${money(order.taxCents)}</dd>
          ${promoCode ? `<dt class="discount">${html(promoCode)}</dt><dd class="discount">−${money(discountCents)}</dd>` : ''}
          <dt>Total</dt><dd>${total}</dd>
        </dl>
      </section>
    </section>
  </details>`
}
