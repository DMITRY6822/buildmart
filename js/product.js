'use strict';

/* ── Stars helper ────────────────────────────────────────────── */
function starsHTML(rating, large = false) {
  const size = large ? 'text-lg' : 'text-sm';
  let html = `<div class="flex items-center gap-0.5">`;
  for (let i = 1; i <= 5; i++) {
    const full = i <= Math.floor(rating);
    const half = !full && (i - 0.5) <= rating;
    html += `<span class="${full ? 'star-full' : half ? 'star-half' : 'star-empty'} ${size}">★</span>`;
  }
  return html + '</div>';
}

/* ── Slider controller ───────────────────────────────────────── */
function initSlider(count) {
  let current = 0;
  const track = document.getElementById('sliderTrack');
  const dots  = () => document.querySelectorAll('.slider-dot');

  function goTo(idx) {
    current = (idx + count) % count;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots().forEach((d, i) => d.classList.toggle('active', i === current));
    document.querySelectorAll('.slider-thumb').forEach((t, i) => {
      t.classList.toggle('ring-2', i === current);
      t.classList.toggle('ring-orange-500', i === current);
    });
  }

  document.getElementById('sliderPrev').addEventListener('click', () => goTo(current - 1));
  document.getElementById('sliderNext').addEventListener('click', () => goTo(current + 1));
  dots().forEach((d, i) => d.addEventListener('click', () => goTo(i)));
  document.querySelectorAll('.slider-thumb').forEach((t, i) => t.addEventListener('click', () => goTo(i)));

  /* Swipe support */
  let startX = 0;
  const viewport = document.getElementById('sliderViewport');
  viewport.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  viewport.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) goTo(dx < 0 ? current + 1 : current - 1);
  });

  goTo(0);
}

/* ── Accordion ───────────────────────────────────────────────── */
function initAccordion() {
  document.querySelectorAll('.acc-header').forEach(header => {
    header.addEventListener('click', () => {
      const item   = header.closest('.acc-item');
      const body   = item.querySelector('.accordion-body');
      const icon   = header.querySelector('.acc-icon');
      const isOpen = body.classList.contains('open');

      document.querySelectorAll('.accordion-body.open').forEach(b => {
        b.classList.remove('open');
        b.closest('.acc-item').querySelector('.acc-icon').style.transform = '';
      });

      if (!isOpen) {
        body.classList.add('open');
        icon.style.transform = 'rotate(180deg)';
      }
    });
    header.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); header.click(); }
    });
  });
}

/* ── Add-to-cart button ──────────────────────────────────────── */
function setupAddBtn(product) {
  function refresh() {
    const btn = document.getElementById('addToCartBtn');
    if (!btn) return;
    const inCart = Store.isInCart(product.id);
    btn.className = btn.className.replace(/bg-orange-600 hover:bg-orange-700|bg-green-600 hover:bg-green-700/g, '').trim();
    if (inCart) {
      btn.classList.add('bg-green-600', 'hover:bg-green-700');
      btn.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg> In Cart`;
    } else {
      btn.classList.add('bg-orange-600', 'hover:bg-orange-700');
      btn.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg> Add to Cart`;
    }
  }

  document.getElementById('addToCartBtn')?.addEventListener('click', () => {
    const qty = parseInt(document.getElementById('qtyInput')?.value || '1', 10);
    Store.addItem(product, qty);
    showToast(`"${product.name}" added to cart`, 'success');
    refresh();
  });

  document.getElementById('viewCartBtn')?.addEventListener('click', () => {
    window.location.href = 'cart.html';
  });

  refresh();
  window.addEventListener('cart-updated', refresh);
}

/* ── Qty control ─────────────────────────────────────────────── */
function setupQtyControl() {
  const input = document.getElementById('qtyInput');
  document.getElementById('qtyDec')?.addEventListener('click', () => {
    if (parseInt(input.value) > 1) input.value = parseInt(input.value) - 1;
  });
  document.getElementById('qtyInc')?.addEventListener('click', () => {
    input.value = parseInt(input.value) + 1;
  });
}

/* ── Build page ──────────────────────────────────────────────── */
function buildPage(p) {
  document.title = `${p.name} — BuildMart`;

  const images = [p.image, p.image, p.image];

  const slidesHTML = images.map(src => `
    <div class="slider-slide flex-shrink-0" style="min-width:100%;height:100%;">
      <img src="${src}" alt="${p.name}" class="w-full h-full object-contain" style="max-height:420px;">
    </div>
  `).join('');

  const thumbsHTML = images.map((src, i) => `
    <div class="slider-thumb aspect-square bg-white rounded-lg overflow-hidden cursor-pointer border-2 border-transparent ${i === 0 ? 'ring-2 ring-orange-500' : ''} transition p-1.5">
      <img src="${src}" alt="View ${i + 1}" class="w-full h-full object-contain">
    </div>
  `).join('');

  const dotsHTML = images.map((_, i) => `
    <div class="slider-dot ${i === 0 ? 'active' : ''}"></div>
  `).join('');

  const specsHTML = Object.entries(p.specs).map(([k, v]) => `
    <div class="flex flex-col">
      <dt class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">${k}</dt>
      <dd class="text-sm text-gray-900 font-medium flex items-start gap-1.5">
        <svg class="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        ${v}
      </dd>
    </div>
  `).join('');

  document.getElementById('productRoot').innerHTML = `
    <!-- Breadcrumb -->
    <nav class="flex items-center gap-2 text-sm text-gray-500 mb-6 flex-wrap">
      <a href="catalog.html" class="hover:text-orange-600 transition font-medium">Products</a>
      <span class="text-gray-300">›</span>
      <a href="catalog.html" class="hover:text-orange-600 transition">${p.category}</a>
      <span class="text-gray-300">›</span>
      <span class="text-gray-800 font-medium truncate max-w-xs">${p.name}</span>
    </nav>

    <!-- Product layout -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 mb-12">

      <!-- ─── Image slider ─── -->
      <div>
        <div class="relative aspect-square bg-gray-100 rounded-lg overflow-hidden mb-3" id="sliderViewport">
          <div class="slider-track w-full h-full" id="sliderTrack">${slidesHTML}</div>

          <button id="sliderPrev" class="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg transition" aria-label="Previous">
            <svg class="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button id="sliderNext" class="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-lg transition" aria-label="Next">
            <svg class="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
          </button>

          <div class="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">${dotsHTML}</div>
        </div>

        <!-- Thumbnails -->
        <div class="grid grid-cols-3 gap-2.5">${thumbsHTML}</div>
      </div>

      <!-- ─── Product info ─── -->
      <div class="flex flex-col">
        <span class="text-xs font-bold text-orange-600 uppercase tracking-widest mb-2">${p.category}</span>
        <h1 class="text-3xl md:text-4xl font-bold text-gray-900 mb-3">${p.name}</h1>

        <div class="flex items-center gap-3 mb-4">
          ${starsHTML(p.rating, true)}
          <span class="text-sm font-semibold text-gray-800">${p.rating.toFixed(1)}</span>
          <span class="text-sm text-gray-500">(${p.reviews} reviews)</span>
        </div>

        <div class="flex items-baseline gap-3 mb-5">
          <span class="text-4xl font-bold text-gray-900">$${p.price.toFixed(2)}</span>
          <span class="text-sm text-green-600 font-semibold bg-green-50 px-2 py-0.5 rounded">In Stock</span>
        </div>

        <p class="text-gray-600 text-sm leading-relaxed mb-6">${p.description}</p>

        <!-- Specs preview (3 key specs) -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 pb-6 border-b border-gray-200">
          ${Object.entries(p.specs).slice(0, 3).map(([k, v]) => `
            <div class="text-center bg-gray-50 rounded-lg p-3">
              <dt class="text-xs text-gray-500 mb-1">${k}</dt>
              <dd class="text-sm font-semibold text-gray-900">${v}</dd>
            </div>
          `).join('')}
        </div>

        <!-- Quantity -->
        <div class="flex items-center gap-3 mb-4">
          <label class="text-sm font-semibold text-gray-700">Quantity:</label>
          <div class="flex items-center gap-2 border border-gray-300 rounded-lg overflow-hidden h-10">
            <button id="qtyDec" class="w-10 h-full flex items-center justify-center hover:bg-gray-50 transition font-bold text-gray-700">−</button>
            <input id="qtyInput" type="number" value="1" min="1" class="w-14 h-full text-center text-sm font-semibold border-x border-gray-300 focus:outline-none focus:ring-1 focus:ring-orange-500">
            <button id="qtyInc" class="w-10 h-full flex items-center justify-center hover:bg-gray-50 transition font-bold text-gray-700">+</button>
          </div>
        </div>

        <!-- CTA buttons -->
        <div class="flex flex-col gap-3 mt-auto">
          <button id="addToCartBtn"
            class="w-full py-4 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition text-sm">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
            </svg>
            Add to Cart
          </button>
          <button id="viewCartBtn"
            class="w-full py-4 border-2 border-orange-600 text-orange-600 hover:bg-orange-50 font-semibold rounded-lg transition text-sm flex items-center justify-center gap-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
            View Cart
          </button>
        </div>
      </div>
    </div>

    <!-- ─── Full specs ─── -->
    <div class="bg-gray-50 rounded-lg p-6 mb-6">
      <h2 class="font-bold text-gray-900 mb-5">Product Specifications</h2>
      <dl class="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">${specsHTML}</dl>
    </div>

    <!-- ─── Accordion ─── -->
    <div class="bg-white border border-gray-200 rounded-lg overflow-hidden mb-10">

      <div class="acc-item border-b border-gray-200">
        <button class="acc-header w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition text-left" tabindex="0">
          <span class="font-semibold text-gray-900 text-sm">Full Description</span>
          <svg class="acc-icon w-4 h-4 text-gray-400 transition-transform duration-200 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="accordion-body open">
          <div class="px-6 pb-5 text-sm text-gray-600 leading-relaxed">
            <p>${p.description}</p>
            <p class="mt-3">All BuildMart products are sourced from certified manufacturers and undergo rigorous quality control before reaching our customers. We stand behind every product with our 30-day satisfaction guarantee.</p>
          </div>
        </div>
      </div>

      <div class="acc-item border-b border-gray-200">
        <button class="acc-header w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition text-left" tabindex="0">
          <span class="font-semibold text-gray-900 text-sm">Specifications</span>
          <svg class="acc-icon w-4 h-4 text-gray-400 transition-transform duration-200 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="accordion-body">
          <div class="px-6 pb-5">
            <dl class="space-y-3">
              ${Object.entries(p.specs).map(([k, v]) => `
                <div class="flex justify-between text-sm border-b border-gray-100 pb-2">
                  <dt class="font-medium text-gray-500">${k}</dt>
                  <dd class="text-gray-900 font-semibold text-right">${v}</dd>
                </div>
              `).join('')}
            </dl>
          </div>
        </div>
      </div>

      <div class="acc-item border-b border-gray-200">
        <button class="acc-header w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition text-left" tabindex="0">
          <span class="font-semibold text-gray-900 text-sm">Shipping & Delivery</span>
          <svg class="acc-icon w-4 h-4 text-gray-400 transition-transform duration-200 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="accordion-body">
          <div class="px-6 pb-5 text-sm text-gray-600 space-y-2">
            <p>• Free delivery on orders over $150</p>
            <p>• Standard shipping: 3–5 business days</p>
            <p>• Express shipping: 1–2 business days</p>
            <p>• Bulk order discounts available — contact us for a quote</p>
            <p>• Returns accepted within 30 days of delivery</p>
          </div>
        </div>
      </div>

      <div class="acc-item">
        <button class="acc-header w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition text-left" tabindex="0">
          <span class="font-semibold text-gray-900 text-sm">Customer Reviews</span>
          <svg class="acc-icon w-4 h-4 text-gray-400 transition-transform duration-200 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="accordion-body">
          <div class="px-6 pb-5 text-sm text-gray-600">
            <div class="flex items-center gap-3 mb-3">
              ${starsHTML(p.rating, true)}
              <span class="text-2xl font-bold text-gray-900">${p.rating.toFixed(1)}</span>
              <span class="text-gray-500">/ 5 based on ${p.reviews} reviews</span>
            </div>
            <p>Customers highly rate the quality and value of this product. Most reviewers noted excellent durability and accurate product descriptions.</p>
          </div>
        </div>
      </div>

    </div>
  `;

  initSlider(images.length);
  initAccordion();
  setupQtyControl();
  setupAddBtn(p);
}

/* ── Init ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const id = parseInt(new URLSearchParams(window.location.search).get('id'), 10);
  const product = PRODUCTS.find(p => p.id === id);

  if (!product) {
    document.getElementById('productRoot').innerHTML = `
      <div class="text-center py-24">
        <p class="text-xl font-bold text-gray-700 mb-2">Product not found</p>
        <p class="text-gray-500 mb-6">The product you're looking for doesn't exist or was removed.</p>
        <a href="catalog.html" class="inline-flex items-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg transition">
          ← Back to Catalog
        </a>
      </div>`;
    return;
  }

  buildPage(product);
});
