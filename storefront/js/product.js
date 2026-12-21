import { api, byIds, listing, productFrom, retry, escapeHtml as html, skuFor } from './api.js'
import { addProduct } from './store.js'
import { icon } from './icons.js'
import { buttonLabel, money, rating } from './layout.js'

const params = new URLSearchParams(location.search)
function createGallery(product) {
  const { images } = product
  const slides = document.querySelector('#slides')
  const thumbs = document.querySelector('#thumbs')
  let current = 0

  function show(index) {
    current = (index + images.length) % images.length
    slides.style.transform = `translateX(-${current * 100}%)`
    Array.from(thumbs.children).forEach((button, i) => {
      button.setAttribute('aria-pressed', i === current)
      slides.children[i].setAttribute('aria-hidden', i !== current)
    })
  }

  images.forEach((src, index) => {
    const image = new Image()
    image.src = src
    image.alt = product.name + ' ' + (index + 1)
    slides.append(image)

    const button = document.createElement('button')
    button.append(image.cloneNode())
    button.onclick = () => show(index)
    thumbs.append(button)
  })
  const prev = document.querySelector('#prev')
  const next = document.querySelector('#next')
  prev.hidden = next.hidden = images.length < 2
  prev.innerHTML = icon('left')
  next.innerHTML = icon('right')
  prev.onclick = () => show(current - 1)
  next.onclick = () => show(current + 1)
  let start
  slides.ontouchstart = (event) => {
    start = event.touches[0].clientX
  }
  slides.ontouchend = (event) => {
    const distance = event.changedTouches[0].clientX - start
    if (Math.abs(distance) > 40) show(current + (distance < 0 ? 1 : -1))
  }
  show(0)
}

function setupPurchase({ id, stock }) {
  const input = document.querySelector('#quantity')
  const add = document.querySelector('#add')
  function setAmount(value) {
    input.value = Math.max(1, Math.min(999, Math.floor(value) || 1))
  }
  input.onchange = () => setAmount(input.valueAsNumber)
  document.querySelector('#decrease').onclick = () => setAmount(input.valueAsNumber - 1)
  document.querySelector('#increase').onclick = () => setAmount(input.valueAsNumber + 1)
  if (!stock) {
    for (const element of [input, add, ...document.querySelectorAll('.quantity button, #buy')])
      element.disabled = true
    add.textContent = 'Out of stock'
    return
  }
  add.innerHTML = buttonLabel(id)
  window.addEventListener('cartchange', () => {
    add.innerHTML = buttonLabel(id)
  })
  add.onclick = async () => {
    await addProduct(id, input.valueAsNumber)
    add.innerHTML = buttonLabel(id)
  }
  document.querySelector('#buy').onclick = async () => {
    if (!(await addProduct(id, input.valueAsNumber))) return
    location.href = 'cart.html'
  }
}

function showProduct(product) {
  document.title = product.name + ' — BuildMart'
  document.querySelector('#name').textContent = product.name
  document.querySelector('h1').textContent = product.name
  document.querySelector('#price').textContent = money(product.price)
  document.querySelector('#score').innerHTML = rating(product.rating)
  document.querySelector('#description').textContent = product.description
  document.querySelector('#benefits').innerHTML = `
    <div>${icon('box')}<p><b>Quality Assured</b>Premium grade material</p></div>
    <div>${icon('truck')}<p><b>Fast Delivery</b>2-5 business days</p></div>
    <div>${icon('shield')}<p><b>Warranty</b>30-day guarantee</p></div>`

  const expand = document.querySelector('#expand')
  const specs = document.querySelector('#specifications')
  specs.querySelector('dl').innerHTML = Object.entries(product.specs)
    .map(([key, value]) => `<dt>${html(key)}</dt><dd>${html(value)}</dd>`)
    .join('')
  expand.insertAdjacentHTML('beforeend', icon('down'))
  expand.onclick = () => {
    specs.inert = !specs.inert
    expand.setAttribute('aria-expanded', !specs.inert)
  }

  createGallery(product)
  setupPurchase(product)
  loadRelated(product)
}

async function loadRelated(product) {
  const grid = document.querySelector('.related .grid')
  grid.textContent = 'Loading…'
  try {
    const { products } = await listing({ limit: 3, exclude: product.sku }, { featured: true })
    if (!products.length) grid.parentElement.hidden = true
    grid.innerHTML = products
      .map(
        (item) =>
          `<a href="product.html?id=${encodeURIComponent(item.id)}"><img src="${html(item.images[0])}" alt="">${html(item.name)}<b>${money(item.price)}</b></a>`,
      )
      .join('')
  } catch {
    retry(grid, () => loadRelated(product), 'Recommendations unavailable.')
  }
}

const main = document.querySelector('main')
const notice = document.createElement('p')
notice.className = 'notice'
notice.setAttribute('role', 'status')
main.before(notice)
main.hidden = true
async function loadProduct() {
  notice.textContent = 'Loading product…'
  const documentId = params.get('documentId')
  const id = params.get('id')
  try {
    let product
    if (documentId) {
      const data = await api('products/' + encodeURIComponent(documentId))
      if (data) product = productFrom(data)
    } else if (skuFor(id)) {
      ;[product] = await byIds([id])
    }
    if (!product) return notFound()
    showProduct(product)
    main.hidden = false
    notice.remove()
  } catch (error) {
    if (error.status === 404) return notFound()
    retry(notice, loadProduct, 'Could not load this product.')
  }
}
function notFound() {
  notice.remove()
  main.innerHTML = '<h1>Product not found</h1><a href="catalog.html">Return to catalog</a>'
  main.hidden = false
}
loadProduct()
