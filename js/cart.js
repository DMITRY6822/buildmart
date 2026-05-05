'use strict';

const PROMO_CODES = { SAVE10: 0.10 };
let appliedDiscount = 0;
let appliedCode = '';

const fmt = (n) => '$' + n.toFixed(2);
const pluralItems = (n) => n === 1 ? '1 item' : `${n} items`;

/* ── Empty state ─────────────────────────────────────────────── */
function renderEmpty() {
  document.getElementById('cartRoot').innerHTML = `
    <div class="empty-cart">
      <div class="empty-cart__icon-wrap">
        <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
          <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <path d="M16 10a4 4 0 01-8 0"/>
        </svg>
      </div>
      <h2 class="empty-cart__title">Your Cart is Empty</h2>
      <p class="empty-cart__sub">Start shopping to add items to your cart.</p>
      <a href="catalog.html" class="empty-cart__btn">Browse Products →</a>
    </div>`;
}

/* ── Cart item row ───────────────────────────────────────────── */
function itemRowHTML(item) {
  return `
    <div class="cart-row" data-id="${item.id}">
      <div class="cart-row__product">
        <a href="product.html?id=${item.id}">
          <img src="${item.image}" alt="${item.name}" class="cart-row__img">
        </a>
        <div class="cart-row__info">
          <a href="product.html?id=${item.id}" class="cart-row__name">${item.name}</a>
          <p class="cart-row__cat">${item.category}</p>
        </div>
      </div>
      <div class="cart-row__price">${fmt(item.price)}</div>
      <div>
        <div class="cart-qty">
          <button class="cart-qty__btn qty-dec" data-id="${item.id}">−</button>
          <span class="cart-qty__val" id="qty_${item.id}">${item.quantity}</span>
          <button class="cart-qty__btn qty-inc" data-id="${item.id}">+</button>
        </div>
      </div>
      <div class="cart-row__total-col">
        <span class="cart-row__total" id="itemTotal_${item.id}">${fmt(item.price * item.quantity)}</span>
        <button class="cart-row__remove" data-remove-id="${item.id}" aria-label="Remove ${item.name}">
          <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6M14 11v6M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    </div>`;
}

/* ── Summary block ───────────────────────────────────────────── */
function summaryHTML() {
  const subtotal = Store.getTotal();
  const discount = subtotal * appliedDiscount;
  const taxable  = subtotal - discount;
  const tax      = taxable * 0.08;
  const total    = taxable + tax;

  return `
    <div class="summary-rows">
      <div class="summary-row">
        <span>Subtotal</span><span class="summary-row__val">${fmt(subtotal)}</span>
      </div>
      ${appliedDiscount > 0 ? `
      <div class="summary-row summary-row--discount">
        <span>Discount (${Math.round(appliedDiscount * 100)}% — ${appliedCode})</span>
        <span class="summary-row__val">−${fmt(discount)}</span>
      </div>` : ''}
      <div class="summary-row">
        <span>Tax (8%)</span><span class="summary-row__val">${fmt(tax)}</span>
      </div>
    </div>
    <div class="summary-total">
      <span class="summary-total__label">Total</span>
      <span class="summary-total__val" id="cartTotal">${fmt(total)}</span>
    </div>
  `;
}

/* ── Full cart render ────────────────────────────────────────── */
function renderCart() {
  const cart = Store.getCart();
  if (cart.length === 0) { renderEmpty(); return; }

  document.getElementById('cartRoot').innerHTML = `
    <div class="cart-page-header">
      <h1 class="cart-page-title">Shopping Cart</h1>
      <a href="catalog.html" class="cart-continue-link">
        <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        Continue Shopping
      </a>
    </div>

    <div class="cart-layout">

      <div class="cart-items-col">
        <div class="cart-table">
          <div class="cart-table__header">
            <div>Product</div>
            <div>Price</div>
            <div>Quantity</div>
            <div class="cart-table__col-total">Total</div>
          </div>
          <div id="cartItemsList">
            ${cart.map(itemRowHTML).join('')}
          </div>
        </div>

        <div class="promo-section">
          <h3 class="promo-section__title">Have a promo code?</h3>
          <div class="promo-row">
            <input id="promoInput" type="text"
              class="promo-input${appliedDiscount > 0 ? ' success' : ''}"
              placeholder="Enter promo code" maxlength="20" autocomplete="off"
              ${appliedDiscount > 0 ? `disabled value="${appliedCode}"` : ''}>
            <button id="promoApply" class="promo-apply-btn" ${appliedDiscount > 0 ? 'disabled' : ''}>
              ${appliedDiscount > 0 ? 'Applied' : 'Apply'}
            </button>
          </div>
          <p id="promoMsg" class="promo-msg${appliedDiscount > 0 ? ' success' : ''}">
            ${appliedDiscount > 0 ? `✓ ${Math.round(appliedDiscount * 100)}% discount applied!` : ''}
          </p>
        </div>
      </div>

      <div class="cart-summary-col">
        <div class="cart-summary">
          <div class="cart-summary__title">
            Order Summary
            <span class="cart-summary__count">${pluralItems(Store.getCount())}</span>
          </div>

          <div id="summaryBlock">${summaryHTML()}</div>

          <button id="checkoutBtn" class="checkout-btn">
            <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Proceed to Checkout
          </button>
          <a href="catalog.html" class="continue-shopping-btn">Continue Shopping</a>

          <div class="shipping-info">
            <p class="shipping-info__title">Shipping Information</p>
            <div class="shipping-info__row">
              <svg class="shipping-info__icon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 5v3h-7V8z"/>
                <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
              </svg>
              <div>
                <p class="shipping-info__label">Estimated Delivery</p>
                <p class="shipping-info__sub">3–5 business days</p>
              </div>
            </div>
            <div class="shipping-info__row">
              <svg class="shipping-info__icon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
              </svg>
              <div>
                <p class="shipping-info__label">Shipping Address</p>
                <p class="shipping-info__sub">Enter at checkout</p>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  `;

  setupEvents();
  setupPromo();
  setupCheckout();
}

/* ── Refresh summary without full re-render ──────────────────── */
function refreshSummary() {
  const block = document.getElementById('summaryBlock');
  if (block) block.innerHTML = summaryHTML();
  const countEl = document.querySelector('.cart-summary__count');
  if (countEl) countEl.textContent = pluralItems(Store.getCount());
}

/* ── Event handlers ──────────────────────────────────────────── */
function setupEvents() {
  const list = document.getElementById('cartItemsList');
  if (!list) return;

  list.addEventListener('click', e => {
    const removeBtn = e.target.closest('[data-remove-id]');
    if (removeBtn) {
      const id = parseInt(removeBtn.dataset.removeId, 10);
      const row = list.querySelector(`[data-id="${id}"]`);
      if (row) {
        row.style.opacity = '0';
        row.style.transform = 'translateX(20px)';
        row.style.transition = 'all 0.25s ease';
        setTimeout(() => {
          Store.removeItem(id);
          if (Store.getCart().length === 0) { renderEmpty(); return; }
          row.remove();
          refreshSummary();
        }, 250);
      }
      return;
    }

    const dec = e.target.closest('.qty-dec');
    if (dec) {
      const id = parseInt(dec.dataset.id, 10);
      const item = Store.getCart().find(i => i.id === id);
      if (!item) return;
      if (item.quantity <= 1) {
        const row = list.querySelector(`[data-id="${id}"]`);
        if (row) {
          row.style.opacity = '0'; row.style.transition = 'opacity 0.2s';
          setTimeout(() => {
            Store.removeItem(id);
            if (Store.getCart().length === 0) { renderEmpty(); return; }
            row.remove(); refreshSummary();
          }, 200);
        }
        return;
      }
      Store.updateQty(id, item.quantity - 1);
      patchRow(id);
      return;
    }

    const inc = e.target.closest('.qty-inc');
    if (inc) {
      const id = parseInt(inc.dataset.id, 10);
      const item = Store.getCart().find(i => i.id === id);
      if (!item) return;
      Store.updateQty(id, item.quantity + 1);
      patchRow(id);
    }
  });
}

function patchRow(id) {
  const item = Store.getCart().find(i => i.id === id);
  if (!item) return;
  const qtyEl   = document.getElementById(`qty_${id}`);
  const totalEl = document.getElementById(`itemTotal_${id}`);
  if (qtyEl)   qtyEl.textContent   = item.quantity;
  if (totalEl) totalEl.textContent = fmt(item.price * item.quantity);
  refreshSummary();
}

/* ── Promo code ──────────────────────────────────────────────── */
function setupPromo() {
  const input = document.getElementById('promoInput');
  const btn   = document.getElementById('promoApply');
  const msg   = document.getElementById('promoMsg');
  if (!input || !btn || appliedDiscount > 0) return;

  const apply = () => {
    const code = input.value.trim().toUpperCase();
    input.classList.remove('error', 'success');
    msg.className = 'promo-msg';
    msg.textContent = '';

    if (!code) {
      input.classList.add('error');
      msg.textContent = 'Please enter a promo code';
      msg.classList.add('error');
      input.focus();
      return;
    }

    if (PROMO_CODES[code] !== undefined) {
      appliedDiscount = PROMO_CODES[code];
      appliedCode = code;
      input.classList.add('success');
      input.disabled = true;
      btn.disabled = true;
      btn.textContent = 'Applied';
      msg.textContent = `✓ ${Math.round(appliedDiscount * 100)}% discount applied!`;
      msg.classList.add('success');
      refreshSummary();
      showToast(`${Math.round(appliedDiscount * 100)}% discount applied!`, 'success');
    } else {
      input.classList.add('error');
      msg.textContent = 'Invalid promo code. Try SAVE10.';
      msg.classList.add('error');
      input.focus();
      showToast('Invalid promo code', 'error');
    }
  };

  btn.addEventListener('click', apply);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
}

/* ── Checkout ────────────────────────────────────────────────── */
function setupCheckout() {
  document.getElementById('checkoutBtn')?.addEventListener('click', () => {
    const subtotal = Store.getTotal();
    const taxable  = subtotal * (1 - appliedDiscount);
    const total    = taxable + taxable * 0.08;
    showToast(`Order placed! Total: ${fmt(total)}. Thank you! 🎉`, 'success');
  });
}

/* ── Init ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', renderCart);
