import { products } from './products.js'
import { addProduct } from './store.js'
import { icon } from './icons.js'
import { buttonLabel, money, rating } from './layout.js'

const id = Number(new URLSearchParams(location.search).get('id'))
const product = products.find((item) => item.id === id)

function createGallery(images) {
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

function setupPurchase() {
  const input = document.querySelector('#quantity')
  const add = document.querySelector('#add')
  function setAmount(value) {
    input.value = Math.max(1, Math.min(999, Math.floor(value) || 1))
  }
  input.onchange = () => setAmount(input.valueAsNumber)
  document.querySelector('#decrease').onclick = () => setAmount(input.valueAsNumber - 1)
  document.querySelector('#increase').onclick = () => setAmount(input.valueAsNumber + 1)
  add.innerHTML = buttonLabel(id)
  add.onclick = () => {
    addProduct(id, input.valueAsNumber)
    add.innerHTML = buttonLabel(id)
  }
  document.querySelector('#buy').onclick = () => {
    addProduct(id, input.valueAsNumber)
    location.href = 'cart.html'
  }
}

function showProduct() {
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
    .map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`)
    .join('')
  expand.insertAdjacentHTML('beforeend', icon('down'))
  expand.onclick = () => {
    specs.inert = !specs.inert
    expand.setAttribute('aria-expanded', !specs.inert)
  }

  const related = products.filter((item) => item.id !== id)
  related.sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
  document.querySelector('.related .grid').innerHTML = related
    .slice(0, 3)
    .map(
      (item) =>
        `<a href="product.html?id=${item.id}"><img src="${item.images[0]}" alt="">${item.name}<b>${money(item.price)}</b></a>`,
    )
    .join('')
  createGallery(product.images)
  setupPurchase()
}

if (product) showProduct()
else
  document.querySelector('main').innerHTML =
    '<h1>Product not found</h1><a href="catalog.html">Вернуться в каталог</a>'
