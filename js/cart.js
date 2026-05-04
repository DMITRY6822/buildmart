'use strict';

const PROMO_CODES = { SAVE10: 0.10 };
let appliedDiscount = 0;
let appliedCode = '';

/* ── Helpers ─────────────────────────────────────────────────── */
const fmt = (n) => '$' + n.toFixed(2);

function pluralItems(n) {
  return n === 1 ? '1 item' : `${n} items`;
}

/* ── Empty state ─────────────────────────────────────────────── */
function renderEmpty() {
  document.getElementById('cartRoot').innerHTML = `
    <div class="max-w-lg mx-auto text-center py-24">
      <div class="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <svg class="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
          <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
        </svg>
      </div>
      <h2 class="text-2xl font-bold text-gray-900 mb-2">Your cart is empty</h2>
      <p class="text-gray-500 mb-8 text-sm">Looks like you haven't added any products yet. Browse our catalog to find what you need.</p>
      <a href="catalog.html" class="inline-flex items-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg transition text-sm">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        Browse Products
      </a>
    </div>`;
}

/* ── Cart item row ───────────────────────────────────────────── */
function itemRowHTML(item) {
  return `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-5 border-b border-gray-200 last:border-b-0 hover:bg-gray-50 transition" data-id="${item.id}">

      <!-- Image + info (col 1-6) -->
      <div class="md:col-span-6 flex items-center gap-4">
        <a href="product.html?id=${item.id}" class="flex-shrink-0">
          <img src="${item.image}" alt="${item.name}" class="w-20 h-20 md:w-24 md:h-24 object-cover rounded-lg border border-gray-200">
        </a>
        <div class="min-w-0">
          <a href="product.html?id=${item.id}" class="font-semibold text-gray-900 text-sm hover:text-orange-600 transition line-clamp-2 block">${item.name}</a>
          <p class="text-xs text-gray-500 mt-1 capitalize">${item.category}</p>
          <p class="text-sm font-medium text-gray-700 mt-1">${fmt(item.price)} each</p>
          <!-- Mobile remove -->
          <button class="remove-btn md:hidden flex items-center gap-1 text-sm text-red-500 hover:text-red-700 mt-2 font-medium" data-remove-id="${item.id}">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/></svg>
            Remove
          </button>
        </div>
      </div>

      <!-- Qty (col 7-9) -->
      <div class="md:col-span-3 flex items-center gap-2">
        <div class="flex items-center gap-2 border border-gray-300 rounded-lg overflow-hidden h-9">
          <button class="qty-dec w-9 h-full flex items-center justify-center hover:bg-gray-50 transition text-gray-700 font-bold" data-id="${item.id}">−</button>
          <span class="qty-val w-10 text-center text-sm font-semibold border-x border-gray-300 py-1.5" id="qty_${item.id}">${item.quantity}</span>
          <button class="qty-inc w-9 h-full flex items-center justify-center hover:bg-gray-50 transition text-gray-700 font-bold" data-id="${item.id}">+</button>
        </div>
      </div>

      <!-- Price (col 10-11) -->
      <div class="md:col-span-2 flex justify-between md:justify-end items-center">
        <span class="md:hidden text-xs text-gray-500 font-medium">Subtotal:</span>
        <span class="font-bold text-gray-900" id="itemTotal_${item.id}">${fmt(item.price * item.quantity)}</span>
      </div>

      <!-- Desktop remove (col 12) -->
      <div class="hidden md:flex md:col-span-1 justify-end">
        <button class="remove-btn text-gray-400 hover:text-red-500 transition p-1 rounded" data-remove-id="${item.id}" aria-label="Remove ${item.name}">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/></svg>
        </button>
      </div>

    </div>`;
}

/* ── Summary block ───────────────────────────────────────────── */
function summaryHTML() {
  const subtotal  = Store.getTotal();
  const discount  = subtotal * appliedDiscount;
  const total     = subtotal - discount;

  return `
    <div class="space-y-3 mb-5 pb-5 border-b border-gray-200">
      <div class="flex justify-between text-sm text-gray-600">
        <span>Subtotal</span><span class="font-medium text-gray-900">${fmt(subtotal)}</span>
      </div>
      <div class="flex justify-between text-sm text-gray-600">
        <span>Shipping</span><span class="text-green-600 font-medium">Free</span>
      </div>
      ${appliedDiscount > 0 ? `
      <div class="flex justify-between text-sm text-green-600 font-semibold">
        <span>Discount (${Math.round(appliedDiscount * 100)}% — ${appliedCode})</span>
        <span>−${fmt(discount)}</span>
      </div>` : ''}
    </div>
    <div class="flex justify-between items-center mb-6">
      <span class="text-lg font-bold text-gray-900">Total</span>
      <span class="text-2xl font-bold text-gray-900" id="cartTotal">${fmt(total)}</span>
    </div>
  `;
}

/* ── Full cart render ────────────────────────────────────────── */
function renderCart() {
  const cart = Store.getCart();
  if (cart.length === 0) { renderEmpty(); return; }

  document.getElementById('cartRoot').innerHTML = `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
      <h1 class="text-3xl font-bold text-gray-900">Shopping Cart</h1>
      <a href="catalog.html" class="text-sm text-orange-600 hover:text-orange-700 font-medium flex items-center gap-1">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        Continue Shopping
      </a>
    </div>

    <div class="flex flex-col lg:flex-row gap-6 items-start">

      <!-- Items list -->
      <div class="flex-1 min-w-0">
        <div class="bg-white border border-gray-200 rounded-lg overflow-hidden">

          <!-- Table header (desktop) -->
          <div class="hidden md:grid grid-cols-12 gap-4 px-5 py-3 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wide bg-gray-50">
            <div class="col-span-6">Product</div>
            <div class="col-span-3">Quantity</div>
            <div class="col-span-2 text-right">Subtotal</div>
            <div class="col-span-1"></div>
          </div>

          <div id="cartItemsList">
            ${cart.map(itemRowHTML).join('')}
          </div>
        </div>

        <!-- Promo code -->
        <div class="bg-white border border-gray-200 rounded-lg p-5 mt-4">
          <h3 class="font-semibold text-gray-900 text-sm mb-3">Have a promo code?</h3>
          <div class="flex gap-2">
            <input id="promoInput" type="text" placeholder="Enter promo code"
              class="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              maxlength="20" autocomplete="off" ${appliedDiscount > 0 ? 'disabled value="' + appliedCode + '"' : ''}>
            <button id="promoApply" class="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg transition text-sm ${appliedDiscount > 0 ? 'opacity-60 cursor-default' : ''}">
              ${appliedDiscount > 0 ? 'Applied' : 'Apply'}
            </button>
          </div>
          <p id="promoMsg" class="text-xs mt-2 min-h-[16px] ${appliedDiscount > 0 ? 'text-green-600 font-medium' : 'text-gray-400'}">
            ${appliedDiscount > 0 ? `✓ ${Math.round(appliedDiscount * 100)}% discount applied!` : ''}
          </p>
        </div>
      </div>

      <!-- Order summary -->
      <div class="w-full lg:w-80 flex-shrink-0">
        <div class="bg-white border border-gray-200 rounded-lg p-6 sticky top-24">
          <h2 class="flex justify-between items-center font-bold text-gray-900 mb-5 text-lg">
            Order Summary
            <span class="text-sm font-normal text-gray-500">${pluralItems(Store.getCount())}</span>
          </h2>

          <div id="summaryBlock">${summaryHTML()}</div>

          <button id="checkoutBtn" class="w-full py-4 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition text-sm mb-3">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Proceed to Checkout
          </button>
          <button class="block w-full py-3 text-center border border-gray-300 rounded-lg hover:bg-gray-50 transition text-sm text-gray-700 font-medium">
            <a href="catalog.html">Continue Shopping</a>
          </button>
        </div>
      </div>

    </div>
  `;

  setupEvents();
  setupPromo();
  setupCheckout();
}

/* ── Update totals without full re-render ────────────────────── */
function refreshSummary() {
  const block = document.getElementById('summaryBlock');
  if (block) block.innerHTML = summaryHTML();
  const countEl = document.querySelector('.sticky h2 span');
  if (countEl) countEl.textContent = pluralItems(Store.getCount());
}

/* ── Event handlers ──────────────────────────────────────────── */
function setupEvents() {
  const list = document.getElementById('cartItemsList');
  if (!list) return;

  list.addEventListener('click', e => {
    /* Remove */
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

    /* Qty dec */
    const dec = e.target.closest('.qty-dec');
    if (dec) {
      const id = parseInt(dec.dataset.id, 10);
      const item = Store.getCart().find(i => i.id === id);
      if (!item) return;
      if (item.quantity <= 1) {
        /* Remove with animation */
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

    /* Qty inc */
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
  const input  = document.getElementById('promoInput');
  const btn    = document.getElementById('promoApply');
  const msg    = document.getElementById('promoMsg');
  if (!input || !btn || appliedDiscount > 0) return;

  const apply = () => {
    const code = input.value.trim().toUpperCase();
    input.classList.remove('border-red-400', 'border-green-400');
    msg.className = 'text-xs mt-2 min-h-[16px]';
    msg.textContent = '';

    if (!code) {
      input.classList.add('border-red-400');
      msg.textContent = 'Please enter a promo code';
      msg.classList.add('text-red-500');
      input.focus();
      return;
    }

    if (PROMO_CODES[code] !== undefined) {
      appliedDiscount = PROMO_CODES[code];
      appliedCode = code;
      input.classList.add('border-green-400');
      input.disabled = true;
      btn.disabled = true;
      btn.textContent = 'Applied';
      btn.classList.add('opacity-60', 'cursor-default');
      msg.textContent = `✓ ${Math.round(appliedDiscount * 100)}% discount applied!`;
      msg.classList.add('text-green-600', 'font-medium');
      refreshSummary();
      showToast(`${Math.round(appliedDiscount * 100)}% discount applied!`, 'success');
    } else {
      input.classList.add('border-red-400');
      msg.textContent = 'Invalid promo code. Try SAVE10.';
      msg.classList.add('text-red-500');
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
    const total = Store.getTotal() * (1 - appliedDiscount);
    showToast(`Order placed! Total: ${fmt(total)}. Thank you! 🎉`, 'success');
  });
}

/* ── Init ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', renderCart);
