'use strict';

let filtered  = [...PRODUCTS];
let minRating = 0;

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

/* ── Product card ────────────────────────────────────────────── */
function cardHTML(p) {
  const inCart = Store.isInCart(p.id);
  return `
    <article class="product-card" data-id="${p.id}">
      <a href="product.html?id=${p.id}" class="product-card__image-link">
        <img src="${p.image}" alt="${p.name}" class="product-card__img" loading="lazy" width="400" height="400">
      </a>
      <div class="product-card__body">
        <a href="product.html?id=${p.id}" class="product-card__title">${p.name}</a>
        <div class="product-card__rating">
          ${starsHTML(p.rating)}
          <span class="product-card__rating-count">(${p.reviews})</span>
        </div>
        <p class="product-card__price">$${p.price.toFixed(2)}</p>
        <p class="product-card__category">${p.category}</p>
        <button
          class="product-card__btn${inCart ? ' in-cart' : ''}"
          data-add-id="${p.id}"
          aria-label="${inCart ? 'In Cart' : 'Add to Cart'}"
        >
          <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            ${inCart
              ? '<polyline points="20 6 9 17 4 12"/>'
              : '<path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>'}
          </svg>
          ${inCart ? 'In Cart' : 'Add to Cart'}
        </button>
      </div>
    </article>
  `;
}

/* ── Render grid ─────────────────────────────────────────────── */
function renderGrid() {
  const grid = document.getElementById('productsGrid');
  document.getElementById('countDisplay').textContent = filtered.length;

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results__icon">🔍</div>
        <p class="no-results__title">No products match your filters.</p>
        <p>Try adjusting the filters or search term.</p>
      </div>`;
    return;
  }
  grid.innerHTML = filtered.map(cardHTML).join('');
}

/* ── Dual-range track fill ───────────────────────────────────── */
function updateRangeTrack() {
  const minEl = document.getElementById('priceMin');
  const maxEl = document.getElementById('priceMaxRange');
  const fill  = document.getElementById('rangeTrackFill');
  if (!minEl || !maxEl || !fill) return;
  const min   = parseFloat(minEl.value);
  const max   = parseFloat(maxEl.value);
  const range = parseFloat(maxEl.max) - parseFloat(maxEl.min);
  fill.style.left  = ((min - parseFloat(maxEl.min)) / range * 100) + '%';
  fill.style.right = ((parseFloat(maxEl.max) - max) / range * 100) + '%';
}

/* ── Filter + sort ───────────────────────────────────────────── */
function applyAll() {
  const search   = document.getElementById('searchInput')?.value.toLowerCase() || '';
  const minPrice = parseFloat(document.getElementById('priceMin')?.value) || 0;
  const maxPrice = parseFloat(document.getElementById('priceMaxRange')?.value) || 400;
  const sort     = document.getElementById('sortSelect').value;

  filtered = PRODUCTS.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search);
    const matchPrice  = p.price >= minPrice && p.price <= maxPrice;
    const matchRating = p.rating >= minRating;
    return matchSearch && matchPrice && matchRating;
  });

  if (sort === 'az')           filtered.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'za')      filtered.sort((a, b) => b.name.localeCompare(a.name));
  else if (sort === 'price-asc')  filtered.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
  else if (sort === 'rating')  filtered.sort((a, b) => b.rating - a.rating);

  renderGrid();
}

/* ── Rating filters ──────────────────────────────────────────── */
function buildRatingFilters() {
  const opts = [
    { val: 5, label: '5+ Stars' },
    { val: 4, label: '4+ Stars' },
    { val: 3, label: '3+ Stars' },
  ];
  document.getElementById('ratingFilters').innerHTML = opts.map(o => `
    <label class="rating-check-label">
      <input type="checkbox" class="rating-check" value="${o.val}">
      <span>${o.label}</span>
    </label>
  `).join('');

  document.querySelectorAll('.rating-check').forEach(cb => {
    cb.addEventListener('change', () => {
      const checked = [...document.querySelectorAll('.rating-check:checked')].map(c => parseFloat(c.value));
      minRating = checked.length > 0 ? Math.min(...checked) : 0;
      applyAll();
    });
  });
}

/* ── Filter panel toggle ─────────────────────────────────────── */
function setupSidebar() {
  const toggle  = document.getElementById('filterToggle');
  const panel   = document.getElementById('filterPanel');
  const btnText = document.getElementById('filterBtnText');
  let open = false;

  toggle.addEventListener('click', () => {
    open = !open;
    panel.classList.toggle('open', open);
    btnText.textContent = open ? 'Hide Filters' : 'Show Filters';
  });
}

/* ── Add to cart ─────────────────────────────────────────────── */
function setupAddToCart() {
  document.getElementById('productsGrid').addEventListener('click', e => {
    const btn = e.target.closest('[data-add-id]');
    if (!btn) return;
    e.preventDefault();
    const id = parseInt(btn.dataset.addId, 10);
    const product = PRODUCTS.find(p => p.id === id);
    if (!product) return;

    Store.addItem(product);
    updateCardBtn(id, true);
    showToast(`"${product.name}" added to cart`, 'success');
  });
}

function updateCardBtn(id, inCart) {
  document.querySelectorAll(`[data-add-id="${id}"]`).forEach(btn => {
    btn.classList.toggle('in-cart', inCart);
    btn.setAttribute('aria-label', inCart ? 'In Cart' : 'Add to Cart');
    btn.innerHTML = `
      <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        ${inCart
          ? '<polyline points="20 6 9 17 4 12"/>'
          : '<path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>'}
      </svg>
      ${inCart ? 'In Cart' : 'Add to Cart'}`;
  });
}

/* ── Init ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  buildRatingFilters();
  setupSidebar();
  setupAddToCart();
  renderGrid();

  document.getElementById('sortSelect').addEventListener('change', applyAll);
  document.getElementById('searchInput')?.addEventListener('input', applyAll);

  document.getElementById('priceMin')?.addEventListener('input', e => {
    const max = parseFloat(document.getElementById('priceMaxRange').value);
    if (parseFloat(e.target.value) > max) e.target.value = max;
    document.getElementById('priceMinLabel').textContent = e.target.value;
    updateRangeTrack();
    applyAll();
  });

  document.getElementById('priceMaxRange').addEventListener('input', e => {
    const min = parseFloat(document.getElementById('priceMin')?.value || 0);
    if (parseFloat(e.target.value) < min) e.target.value = min;
    document.getElementById('priceMaxLabel').textContent = e.target.value;
    updateRangeTrack();
    applyAll();
  });

  document.getElementById('resetFilters').addEventListener('click', () => {
    minRating = 0;
    const minEl = document.getElementById('priceMin');
    const maxEl = document.getElementById('priceMaxRange');
    if (minEl) minEl.value = 0;
    maxEl.value = 400;
    document.getElementById('priceMinLabel').textContent = 0;
    document.getElementById('priceMaxLabel').textContent = 400;
    document.getElementById('sortSelect').value = '';
    document.querySelectorAll('.rating-check').forEach(cb => cb.checked = false);
    if (document.getElementById('searchInput')) document.getElementById('searchInput').value = '';
    updateRangeTrack();
    applyAll();
  });

  updateRangeTrack();

  window.addEventListener('cart-updated', () => {
    PRODUCTS.forEach(p => updateCardBtn(p.id, Store.isInCart(p.id)));
  });
});
