'use strict';

/* ── Product catalogue (static data from BuildMart design) ────── */
const PRODUCTS = [
  {
    id: 1,
    name: 'Premium Cement Bags',
    category: 'Cement & Concrete',
    price: 24.99,
    rating: 5,
    reviews: 128,
    image: 'https://images.unsplash.com/photo-1718117075248-3d3c3cd65264?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800',
    description: 'Professional-grade Portland Cement Type I/II for all construction projects. Delivers excellent compressive strength and consistent results in all weather conditions. Perfect for foundations, slabs, walls, and general masonry work.',
    specs: {
      'Weight': '50 lbs (22.7 kg)',
      'Type': 'Portland Cement Type I/II',
      'Compressive Strength': '4000 PSI',
      'Setting Time': '45–60 minutes',
      'Coverage': 'Approximately 0.45 cubic feet',
      'Storage Life': '1 year in dry conditions',
    },
  },
  {
    id: 2,
    name: 'Premium Lumber Planks',
    category: 'Wood & Lumber',
    price: 89.99,
    rating: 4.5,
    reviews: 94,
    image: 'https://images.unsplash.com/photo-1764025390519-1ccc15d719a8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800',
    description: 'Premium Select Douglas Fir lumber planks for structural framing and general construction. Kiln-dried for dimensional stability and a pressure-treated option is available for outdoor applications.',
    specs: {
      'Dimensions': '2×6×16 feet',
      'Wood Type': 'Douglas Fir',
      'Grade': 'Premium Select',
      'Moisture Content': '<19%',
      'Treatment': 'Pressure-treated option available',
      'Quantity': 'Sold individually',
    },
  },
  {
    id: 3,
    name: 'Red Clay Bricks',
    category: 'Bricks & Blocks',
    price: 0.89,
    rating: 4,
    reviews: 207,
    image: 'https://images.unsplash.com/photo-1761358270922-5a4df4ab9782?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800',
    description: 'Traditional fire-hardened clay bricks with a classic red finish. Ideal for load-bearing walls, decorative facades, garden paths, and landscaping. Excellent durability and weather resistance.',
    specs: {
      'Material': 'Fire-hardened clay',
      'Dimensions': '7.5×3.5×2.25 inches',
      'Water Absorption': '<8%',
      'Color': 'Classic red',
      'Compressive Strength': '3000 PSI min',
      'Weight': '4.5 lbs each',
    },
  },
  {
    id: 4,
    name: 'Steel I-Beams',
    category: 'Steel & Metal',
    price: 349.99,
    rating: 5,
    reviews: 56,
    image: 'https://images.unsplash.com/photo-1707236527163-bd3478178466?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800',
    description: 'ASTM A992 Grade 50 structural steel I-beams for heavy-duty commercial and residential construction. Mill finish provides excellent weldability. Suitable for bridges, multi-story buildings, and industrial structures.',
    specs: {
      'Length': '20 feet',
      'Profile': 'W10×49',
      'Grade': 'ASTM A992 Grade 50 Steel',
      'Yield Strength': '50 ksi min',
      'Finish': 'Mill finish',
      'Weight': '49 lbs/ft',
    },
  },
  {
    id: 5,
    name: 'Exterior Paint Set',
    category: 'Paint & Coatings',
    price: 45.99,
    rating: 3.5,
    reviews: 183,
    image: 'https://images.unsplash.com/photo-1673297821205-e0575bbc2ab7?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800',
    description: 'Weather-resistant exterior paint with superior color retention. Formulated to withstand UV rays, rain, and extreme temperatures. Perfect for residential and commercial exterior applications.',
    specs: {
      'Volume': '5 gallons',
      'Finish': 'Satin',
      'Dry Time': '2–4 hours',
      'Recoat Time': '4 hours',
      'Colors': 'Assorted neutral tones',
      'Coverage': '400 sq ft per gallon',
    },
  },
  {
    id: 6,
    name: 'Plywood Sheets',
    category: 'Wood & Lumber',
    price: 52.99,
    rating: 4.5,
    reviews: 142,
    image: 'https://images.unsplash.com/photo-1704167674713-649193461719?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800',
    description: 'Exterior grade softwood plywood sheets for structural and non-structural applications. 7-ply construction provides excellent strength-to-weight ratio. Suitable for roof decking, subflooring, and wall sheathing.',
    specs: {
      'Dimensions': '4×8 feet',
      'Thickness': '3/4 inch',
      'Plies': '7',
      'Exposure': 'Exterior grade',
      'Veneer': 'Softwood',
      'Weight': '~60 lbs',
    },
  },
];

/* ── Cart store ──────────────────────────────────────────────── */
const Store = (() => {
  const KEY = 'buildmart_cart';

  const getCart = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); }
    catch { return []; }
  };

  const saveCart = (cart) => {
    localStorage.setItem(KEY, JSON.stringify(cart));
    _updateAllBadges();
    window.dispatchEvent(new CustomEvent('cart-updated', { detail: { cart } }));
  };

  const addItem = (product, qty = 1) => {
    const cart = getCart();
    const idx = cart.findIndex(i => i.id === product.id);
    if (idx > -1) {
      cart[idx].quantity += qty;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        category: product.category,
        quantity: qty,
      });
    }
    saveCart(cart);
  };

  const removeItem = (id) => saveCart(getCart().filter(i => i.id !== id));

  const updateQty = (id, quantity) => {
    if (quantity <= 0) { removeItem(id); return; }
    const cart = getCart();
    const item = cart.find(i => i.id === id);
    if (item) { item.quantity = quantity; saveCart(cart); }
  };

  const isInCart = (id) => getCart().some(i => i.id === id);

  const getCount = () => getCart().reduce((s, i) => s + i.quantity, 0);

  const getTotal = () => getCart().reduce((s, i) => s + i.price * i.quantity, 0);

  const _updateAllBadges = () => {
    const count = getCount();
    document.querySelectorAll('.cart-badge').forEach(badge => {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'flex' : 'none';
    });
  };

  const init = () => _updateAllBadges();

  return { getCart, addItem, removeItem, updateQty, isInCart, getCount, getTotal, init };
})();

/* ── Toast ───────────────────────────────────────────────────── */
function showToast(message, type = 'info') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none';
    document.body.appendChild(container);
  }
  const colors = { success: 'bg-green-700', error: 'bg-red-600', info: 'bg-orange-600' };
  const icons  = { success: '✓', error: '✕', info: '🛒' };
  const toast = document.createElement('div');
  toast.className = `${colors[type] || colors.info} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 text-sm font-medium max-w-xs pointer-events-auto animate-slide-in`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 350);
  }, 2800);
}

/* ── Header burger + active nav ──────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  Store.init();

  /* Active nav link */
  const path = window.location.pathname.split('/').pop() || 'catalog.html';
  document.querySelectorAll('.nav-link').forEach(a => {
    if (a.getAttribute('href') === path) a.classList.add('text-orange-600', '!text-orange-600');
  });

  /* Burger menu */
  const burger   = document.getElementById('burgerBtn');
  const mobileNav = document.getElementById('mobileNav');
  if (burger && mobileNav) {
    burger.addEventListener('click', () => mobileNav.classList.toggle('hidden'));
    document.addEventListener('click', e => {
      if (!burger.contains(e.target) && !mobileNav.contains(e.target)) {
        mobileNav.classList.add('hidden');
      }
    });
  }
});
