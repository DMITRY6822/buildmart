import { labels, retry } from './api.js'
import { setupAccount } from './account.js'
import { updateBadge, inCart } from './store.js'
import { icon } from './icons.js'

export const money = (value) => '$' + value.toFixed(2)

export function rating(value) {
  const stars = Array.from({ length: 5 }, (_, i) => {
    const filled = value >= i + 1 ? 'full' : value > i ? 'half' : ''
    return `<span class="${filled}">${icon('star')}</span>`
  })
  return `<div class="rating">${stars.join('')} <small>(${value.toFixed(1)})</small></div>`
}

export function buttonLabel(id) {
  return inCart(id) ? icon('check') + ' In Cart' : icon('cart') + ' Add to Cart'
}

document.querySelector('header').innerHTML = `
  <div class="container header-row">
    <a class="brand" href="catalog.html" aria-label="BuildMart">
      <span>BM</span><strong>BuildMart</strong>
    </a>
    <nav id="nav" aria-label="Main">
      <a href="catalog.html">Products</a>
      <details id="categories">
        <summary>Categories</summary>
        <div>Loading…</div>
      </details>
      <button data-info="Deals">Deals</button>
      <a href="#about">About</a>
    </nav>
    <form class="search" role="search" action="catalog.html">
      ${icon('search')}
      <input type="search" aria-label="Search products" name="q" placeholder="Search products...">
    </form>
    <div class="actions">
      <button id="account" aria-label="Sign in"></button>
      <button id="search-toggle" aria-label="Search" aria-expanded="false">${icon('search')}</button>
      <a class="cart-link" href="cart.html">${icon('cart')}<span id="badge" aria-live="polite" hidden></span></a>
      <button id="menu-toggle" aria-label="Menu" aria-expanded="false">${icon('menu')}</button>
    </div>
  </div>
  <p id="storage-warning" hidden>Browser storage is unavailable. Changes may be lost on reload.</p>`
updateBadge()

document.querySelector('footer').innerHTML = `
  <div class="footer-grid">
    <section id="about">
      <h3>BuildMart</h3>
      <p>Your trusted source for premium building materials and construction supplies since 1995.</p>
      <div class="socials"><span aria-hidden="true" data-network="Facebook">
              <svg fill="currentColor" viewBox="0 0 24 24"><path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/></svg>
            </span>
            <span aria-hidden="true" data-network="Twitter">
              <svg fill="currentColor" viewBox="0 0 24 24"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>
            </span>
            <span aria-hidden="true" data-network="Instagram">
              <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.5" fill="currentColor"/></svg>
            </span>
            <span aria-hidden="true" data-network="LinkedIn">
              <svg fill="currentColor" viewBox="0 0 24 24"><path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>
            </span></div>
    </section>
    <section>
      <h3>Quick Links</h3>
      <a href="#about">About Us</a>
      <a href="catalog.html">Products</a>
      <button data-info="Delivery Info">Delivery Info</button>
      <button data-info="Returns Policy">Returns Policy</button>
    </section>
    <section>
      <h3>Customer Service</h3>
      <a href="#contacts">Contact Us</a>
      <button data-info="FAQs">FAQs</button>
      <button data-info="Shipping & Tracking">Shipping & Tracking</button>
      <button data-info="Privacy Policy">Privacy Policy</button>
    </section>
    <section>
      <h3>Newsletter</h3>
      <p>Subscribe for updates and exclusive deals.</p>
      <form id="newsletter">
        <input aria-label="Email" type="email" placeholder="Your email" required>
        <button class="primary" aria-label="Subscribe">${icon('mail')}</button>
      </form>
    </section>
  </div>
  <div id="contacts">
    <p><b>Phone</b>1-800-BUILD-MART</p>
    <p><b>Email</b><a href="mailto:support@buildmart.com">support@buildmart.com</a></p>
    <p><b>Address</b>123 Construction Ave, Builder City, BC 12345</p>
  </div>
  <p class="copyright">© 2026 BuildMart. All rights reserved.</p>
  <dialog aria-labelledby="dialog-title">
    <h2 id="dialog-title"></h2>
    <p></p>
    <form method="dialog"><button class="primary">Close</button></form>
  </dialog>`

const info = {
  Deals: 'Use SAVE10 in your cart for 10% off the order total.',
  'Delivery Info': 'Estimated delivery takes 3–5 business days.',
  'Returns Policy': 'Contact support@buildmart.com about our 30-day guarantee.',
  FAQs: 'To change quantities, use the + and − controls in your cart. Enter a promo code below your items and select Apply.',
  'Shipping & Tracking': 'Estimated delivery takes 3–5 business days. Tracking is unavailable in this demo.',
  'Privacy Policy':
    'Your cart and promo code are saved in this browser. Account details are sent to the store server when you sign in or register.',
  Newsletter: 'Subscriptions are unavailable in this demo. Your email has not been saved.',
  Checkout: 'Checkout is unavailable in this demo. Your cart is saved and no order has been placed.',
}

function showInfo(title) {
  const dialog = document.querySelector('footer dialog')
  dialog.querySelector('h2').textContent = title
  dialog.querySelector('p').textContent = info[title]
  dialog.showModal()
}

const nav = document.querySelector('#nav')
const menuToggle = document.querySelector('#menu-toggle')
const search = document.querySelector('.search')
const searchToggle = document.querySelector('#search-toggle')
const categoryMenu = document.querySelector('#categories')
setupAccount()
async function loadCategories() {
  const menu = categoryMenu.querySelector('div')
  menu.textContent = 'Loading…'
  try {
    const categories = await labels('categories')
    menu.replaceChildren(
      ...categories.map(({ name }) => {
        const link = document.createElement('a')
        link.textContent = name
        link.href = 'catalog.html?category=' + encodeURIComponent(name)
        return link
      }),
    )
    if (!categories.length) menu.textContent = 'No categories'
  } catch {
    retry(menu, loadCategories, 'Categories unavailable.')
  }
}
loadCategories()

function closeMenus() {
  categoryMenu.open = false
  nav.classList.remove('open')
  search.classList.remove('open')
  menuToggle.setAttribute('aria-expanded', 'false')
  searchToggle.setAttribute('aria-expanded', 'false')
}

function toggleMenu(menu, button) {
  const wasOpen = menu.classList.contains('open')
  closeMenus()
  if (!wasOpen) {
    menu.classList.add('open')
    button.setAttribute('aria-expanded', 'true')
  }
}

menuToggle.onclick = () => toggleMenu(nav, menuToggle)
searchToggle.onclick = () => {
  toggleMenu(search, searchToggle)
  if (search.classList.contains('open')) search.querySelector('input').focus()
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenus()
})
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-info]')
  if (button) showInfo(button.dataset.info)
  if (button || event.target.closest('a') || !event.target.closest('header')) closeMenus()
  if (!categoryMenu.contains(event.target)) categoryMenu.open = false
})
document.querySelector('#newsletter').onsubmit = (event) => {
  event.preventDefault()
  showInfo('Newsletter')
  event.target.reset()
}
