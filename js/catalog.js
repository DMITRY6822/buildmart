'use strict';

let filtered  = [...PRODUCTS];
let minRating = 0;
let selCats   = new Set();
let sidebarOpen = false;

/* ── Star renderer ───────────────────────────────────────────── */
function starsHTML(rating) {
  let html = '<div class="flex items-center gap-0.5">';
  for (let i = 1; i <= 5; i++) {
    const full = i <= Math.floor(rating);
    const half = !full && (i - 0.5) <= rating;
    html += `<span class="${full ? 'star-full' : half ? 'star-half' : 'star-empty'} text-sm">★</span>`;
  }
  return html + '</div>';
}

/* ── Product card HTML ───────────────────────────────────────── */
function cardHTML(p) {
  const inCart = Store.isInCart(p.id);
  return `
    <article class="group bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition cursor-pointer" data-id="${p.id}">
      <a href="product.html?id=${p.id}" class="block aspect-square bg-gray-100 overflow-hidden">
        <img src="${p.image}" alt="${p.name}"
          class="w-full h-full object-cover group-hover:scale-105 transition duration-300"
          loading="lazy" width="400" height="400">
      </a>
      <div class="p-4">
        <span class="text-xs font-semibold text-orange-600 uppercase tracking-wide">${p.category}</span>
        <a href="product.html?id=${p.id}" class="block">
          <h3 class="font-semibold text-gray-900 mt-1 mb-2 group-hover:text-orange-600 transition line-clamp-2 text-sm leading-snug">${p.name}</h3>
        </a>
        <div class="flex items-center gap-1.5 mb-3">
          ${starsHTML(p.rating)}
          <span class="text-xs text-gray-500">(${p.reviews})</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-xl font-bold text-gray-900">$${p.price.toFixed(2)}</span>
          <button
            class="add-btn flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white rounded-lg transition ${inCart ? 'bg-green-600 hover:bg-green-700' : 'bg-orange-600 hover:bg-orange-700'}"
            data-add-id="${p.id}"
            aria-label="${inCart ? 'In Cart' : 'Add to Cart'}"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
              ${inCart
                ? '<polyline points="20 6 9 17 4 12"/>'
                : '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'}
            </svg>
            ${inCart ? 'In Cart' : 'Add to Cart'}
          </button>
        </div>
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
      <div class="col-span-full text-center py-20 text-gray-500">
        <div class="text-5xl mb-4">🔍</div>
        <p class="text-lg font-semibold text-gray-700 mb-1">No products match your filters.</p>
        <p class="text-sm">Try adjusting the filters or search term.</p>
      </div>`;
    return;
  }
  grid.innerHTML = filtered.map(cardHTML).join('');
}

/* ── Filter + sort ───────────────────────────────────────────── */
function applyAll() {
  const search   = document.getElementById('searchInput')?.value.toLowerCase() || '';
  const minPrice = parseFloat(document.getElementById('priceMin').value) || 0;
  const maxPrice = parseFloat(document.getElementById('priceMax').value) || Infinity;
  const sort     = document.getElementById('sortSelect').value;

  filtered = PRODUCTS.filter(p => {
    const matchSearch   = !search || p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search);
    const matchPrice    = p.price >= minPrice && p.price <= maxPrice;
    const matchRating   = p.rating >= minRating;
    const matchCategory = selCats.size === 0 || selCats.has(p.category);
    return matchSearch && matchPrice && matchRating && matchCategory;
  });

  if (sort === 'az')          filtered.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'za')     filtered.sort((a, b) => b.name.localeCompare(a.name));
  else if (sort === 'price-asc')  filtered.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
  else if (sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);

  renderGrid();
}

/* ── Category filter checkboxes ──────────────────────────────── */
function buildCategoryFilters() {
  const cats = [...new Set(PRODUCTS.map(p => p.category))].sort();
  const container = document.getElementById('categoryFilters');
  container.innerHTML = cats.map(cat => `
    <label class="flex items-center gap-2.5 cursor-pointer group">
      <input type="checkbox" class="cat-check w-4 h-4 rounded border-gray-300 text-orange-600 accent-orange-600 cursor-pointer" value="${cat}">
      <span class="text-sm text-gray-700 group-hover:text-gray-900">${cat}</span>
      <span class="ml-auto text-xs text-gray-400">${PRODUCTS.filter(p => p.category === cat).length}</span>
    </label>
  `).join('');

  container.querySelectorAll('.cat-check').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) selCats.add(cb.value);
      else selCats.delete(cb.value);
      applyAll();
    });
  });
}

/* ── Rating filter ───────────────────────────────────────────── */
function buildRatingFilters() {
  const opts = [
    { val: 0, label: 'All ratings' },
    { val: 4, label: '4★ & above' },
    { val: 3, label: '3★ & above' },
    { val: 2, label: '2★ & above' },
  ];
  document.getElementById('ratingFilters').innerHTML = opts.map(o => `
    <label class="flex items-center gap-2.5 cursor-pointer group">
      <input type="radio" name="ratingFilter" class="w-4 h-4 accent-orange-600 cursor-pointer" value="${o.val}" ${o.val === 0 ? 'checked' : ''}>
      <span class="text-sm text-gray-700 flex items-center gap-1">
        ${o.val > 0 ? `<span class="text-yellow-400">${'★'.repeat(o.val)}</span>` : ''}
        ${o.label}
      </span>
    </label>
  `).join('');

  document.querySelectorAll('input[name="ratingFilter"]').forEach(r => {
    r.addEventListener('change', () => { minRating = parseFloat(r.value); applyAll(); });
  });
}

/* ── Sidebar toggle (mobile) ─────────────────────────────────── */
function setupSidebar() {
  const toggle   = document.getElementById('filterToggle');
  const mobile   = document.getElementById('mobileSidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  const closeBtn = document.getElementById('closeSidebar');
  const btnText  = document.getElementById('filterBtnText');

  /* Desktop sidebar toggle */
  const desktopSidebar = document.getElementById('sidebar');
  toggle.addEventListener('click', () => {
    if (window.innerWidth >= 1024) {
      sidebarOpen = !sidebarOpen;
      desktopSidebar.classList.toggle('hidden', !sidebarOpen);
      desktopSidebar.classList.toggle('lg:block', sidebarOpen);
      btnText.textContent = sidebarOpen ? 'Hide Filters' : 'Show Filters';
    } else {
      mobile.style.transform = 'translateX(0)';
      overlay.classList.add('show');
      document.body.style.overflow = 'hidden';
    }
  });

  const closeMobile = () => {
    mobile.style.transform = 'translateX(-100%)';
    overlay.classList.remove('show');
    document.body.style.overflow = '';
  };

  closeBtn?.addEventListener('click', closeMobile);
  overlay.addEventListener('click', closeMobile);

  /* Clone sidebar content into mobile drawer */
  const mobileContent = document.getElementById('mobileSidebarContent');
  mobileContent.innerHTML = document.getElementById('sidebarInner').innerHTML;
}

/* ── Add to cart (event delegation) ─────────────────────────── */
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
    btn.className = btn.className.replace(/bg-orange-600 hover:bg-orange-700|bg-green-600 hover:bg-green-700/g, '').trim();
    btn.classList.add(...(inCart ? ['bg-green-600', 'hover:bg-green-700'] : ['bg-orange-600', 'hover:bg-orange-700']));
    btn.innerHTML = `
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
        ${inCart ? '<polyline points="20 6 9 17 4 12"/>' : '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'}
      </svg>
      ${inCart ? 'In Cart' : 'Add to Cart'}`;
  });
}

/* ── Init ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  buildCategoryFilters();
  buildRatingFilters();
  setupSidebar();
  setupAddToCart();
  renderGrid();

  document.getElementById('sortSelect').addEventListener('change', applyAll);
  document.getElementById('searchInput')?.addEventListener('input', applyAll);
  document.getElementById('priceMin').addEventListener('input', () => {
    document.getElementById('priceMinLabel').textContent = document.getElementById('priceMin').value;
    applyAll();
  });
  document.getElementById('priceMax').addEventListener('input', () => {
    document.getElementById('priceMaxLabel').textContent = document.getElementById('priceMax').value;
    document.getElementById('priceMaxRange').value = document.getElementById('priceMax').value;
    applyAll();
  });
  document.getElementById('priceMaxRange').addEventListener('input', e => {
    document.getElementById('priceMax').value = e.target.value;
    document.getElementById('priceMaxLabel').textContent = e.target.value;
    applyAll();
  });
  document.getElementById('resetFilters').addEventListener('click', () => {
    minRating = 0; selCats.clear();
    document.getElementById('priceMin').value = 0;
    document.getElementById('priceMax').value = 400;
    document.getElementById('priceMaxRange').value = 400;
    document.getElementById('priceMinLabel').textContent = 0;
    document.getElementById('priceMaxLabel').textContent = 400;
    document.getElementById('sortSelect').value = '';
    document.querySelectorAll('.cat-check').forEach(cb => cb.checked = false);
    document.querySelector('input[name="ratingFilter"][value="0"]').checked = true;
    if (document.getElementById('searchInput')) document.getElementById('searchInput').value = '';
    applyAll();
  });

  window.addEventListener('cart-updated', () => {
    PRODUCTS.forEach(p => updateCardBtn(p.id, Store.isInCart(p.id)));
  });
});
