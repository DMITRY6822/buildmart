'use strict';

/* ── Stars ───────────────────────────────────────────────────── */
function starsHTML(rating) {
  let html = '<div class="stars">';
  for (let i = 1; i <= 5; i++) {
    const full = i <= Math.floor(rating);
    const half = !full && (i - 0.5) <= rating;
    html += `<span class="${full ? 'star-full' : half ? 'star-half' : 'star-empty'}">★</span>`;
  }
  return html + '</div>';
}

/* ── Slider ──────────────────────────────────────────────────── */
function initSlider(count) {
  let current = 0;
  const track = document.getElementById('sliderTrack');

  function goTo(idx) {
    current = (idx + count) % count;
    track.style.transform = `translateX(-${current * 100}%)`;
    document.querySelectorAll('.slider-thumb').forEach((t, i) => {
      t.classList.toggle('active', i === current);
    });
  }

  document.getElementById('sliderPrev').addEventListener('click', () => goTo(current - 1));
  document.getElementById('sliderNext').addEventListener('click', () => goTo(current + 1));
  document.querySelectorAll('.slider-thumb').forEach((t, i) => t.addEventListener('click', () => goTo(i)));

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
    btn.classList.toggle('in-cart', inCart);
    if (inCart) {
      btn.innerHTML = `<svg fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg> In Cart`;
    } else {
      btn.innerHTML = `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg> Add to Cart`;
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
    <div class="slider-slide">
      <img src="${src}" alt="${p.name}">
    </div>
  `).join('');

  const thumbsHTML = images.map((src, i) => `
    <div class="slider-thumb${i === 0 ? ' active' : ''}">
      <img src="${src}" alt="View ${i + 1}">
    </div>
  `).join('');

  const related = PRODUCTS
    .filter(pr => pr.id !== p.id)
    .sort((a, b) => (b.category === p.category ? 1 : 0) - (a.category === p.category ? 1 : 0))
    .slice(0, 3);

  const relatedHTML = related.map(pr => `
    <a href="product.html?id=${pr.id}" class="related-card">
      <div class="related-card__image">
        <img src="${pr.image}" alt="${pr.name}" loading="lazy">
      </div>
      <div class="related-card__body">
        <h3 class="related-card__name">${pr.name}</h3>
        <p class="related-card__cat">${pr.category}</p>
        <p class="related-card__price">$${pr.price.toFixed(2)}</p>
      </div>
    </a>
  `).join('');

  const specsHTML = Object.entries(p.specs).map(([k, v]) => `
    <div class="specs-item">
      <span class="specs-item__key">${k}</span>
      <span class="specs-item__val">${v}</span>
    </div>
  `).join('');

  document.getElementById('productRoot').innerHTML = `
    <nav class="breadcrumb">
      <a href="catalog.html">Products</a>
      <span class="breadcrumb__sep">/</span>
      <span class="breadcrumb__current">${p.name}</span>
    </nav>

    <div class="product-page-grid">

      <!-- Left: image slider -->
      <div>
        <div class="product-slider" id="sliderViewport">
          <div class="slider-track" id="sliderTrack">${slidesHTML}</div>
          <button id="sliderPrev" class="slider-btn slider-btn--prev" aria-label="Previous">
            <svg fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button id="sliderNext" class="slider-btn slider-btn--next" aria-label="Next">
            <svg fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>
        <div class="slider-thumbs">${thumbsHTML}</div>
      </div>

      <!-- Right: product info -->
      <div class="product-info-col">
        <h1 class="product-title">${p.name}</h1>

        <div class="product-rating">
          ${starsHTML(p.rating)}
          <span class="product-rating__count">(${p.rating.toFixed(1)})</span>
        </div>

        <div class="product-price">
          <span class="product-price__amount">$${p.price.toFixed(2)}</span>
          <span class="product-price__unit">/unit</span>
        </div>

        <div class="product-badges">
          <div class="product-badge">
            <div class="product-badge__icon product-badge__icon--orange">
              <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div>
              <p class="product-badge__title">Quality Assured</p>
              <p class="product-badge__sub">Premium grade material</p>
            </div>
          </div>
          <div class="product-badge">
            <div class="product-badge__icon product-badge__icon--blue">
              <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 5v3h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
            </div>
            <div>
              <p class="product-badge__title">Fast Delivery</p>
              <p class="product-badge__sub">2–5 business days</p>
            </div>
          </div>
          <div class="product-badge">
            <div class="product-badge__icon product-badge__icon--yellow">
              <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
            </div>
            <div>
              <p class="product-badge__title">Warranty</p>
              <p class="product-badge__sub">30-day guarantee</p>
            </div>
          </div>
        </div>

        <p class="qty-label">Quantity</p>
        <div class="qty-control">
          <button id="qtyDec" class="qty-control__btn">−</button>
          <input id="qtyInput" type="number" value="1" min="1" class="qty-control__input">
          <button id="qtyInc" class="qty-control__btn">+</button>
        </div>

        <div class="product-actions">
          <button id="addToCartBtn" class="btn-add-to-cart">
            <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
            </svg>
            Add to Cart
          </button>
          <button id="viewCartBtn" class="btn-buy-now">Buy Now</button>
        </div>

        <div class="product-description">
          <h3 class="product-description__title">Description</h3>
          <p class="product-description__text">${p.description}</p>
        </div>

        <div class="accordion">
          <div class="acc-item">
            <button class="acc-header" tabindex="0">
              <span class="acc-header-title">Technical Specifications</span>
              <svg class="acc-icon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div class="accordion-body">
              <div class="acc-body-inner">
                ${specsHTML}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="related-section">
      <h2 class="related-section__title">Related Products</h2>
      <div class="related-grid">${relatedHTML}</div>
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
      <div class="empty-cart">
        <div class="empty-cart__icon-wrap">
          <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </div>
        <h2 class="empty-cart__title">Product Not Found</h2>
        <p class="empty-cart__sub">The product you're looking for doesn't exist or was removed.</p>
        <a href="catalog.html" class="empty-cart__btn">← Back to Catalog</a>
      </div>`;
    return;
  }

  buildPage(product);
});
