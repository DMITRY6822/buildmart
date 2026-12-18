import { products } from './products.js'
import { addProduct } from './store.js'
import { selectProducts } from './shop.js'
import { icon } from './icons.js'
import { buttonLabel, money, rating } from './layout.js'

const grid = document.querySelector('#products')
const form = document.querySelector('#filters form')
const toggle = document.querySelector('#toggle')
const min = document.querySelector('#min')
const max = document.querySelector('#max')
const sort = document.querySelector('#sort')
const search = document.querySelector('.search input')
const categoryButton = document.querySelector('#category')
const params = new URLSearchParams(location.search)
let category = params.get('category')
search.value = params.get('q') || ''

function card(product) {
  const link = 'product.html?id=' + product.id
  return `<article class="panel card">
    <a class="photo" href="${link}"><img src="${product.images[0]}" alt="${product.name}"></a>
    <div class="card-content">
      <h3><a href="${link}">${product.name}</a></h3>
      ${rating(product.rating)}
      <strong>${money(product.price)}</strong>
      <p>${product.category}</p>
      <button class="primary" data-id="${product.id}">${buttonLabel(product.id)}</button>
    </div>
  </article>`
}

function render() {
  const checked = form.querySelector('input:checked')
  const results = selectProducts(products, {
    min: min.value,
    max: max.value,
    rating: checked?.value,
    query: search.value,
    category,
    sort: sort.value,
  })
  document.querySelector('#count').textContent =
    'Showing ' + results.length + (results.length === 1 ? ' product' : ' products')
  categoryButton.hidden = !category
  categoryButton.textContent = category + ' ×'
  grid.innerHTML = results.map(card).join('') || '<p>No products match your filters.</p>'
  const range = document.querySelector('.range')
  range.style.setProperty('--start', (min.value / max.max) * 100 + '%')
  range.style.setProperty('--end', (max.value / max.max) * 100 + '%')
  min.style.zIndex = min.valueAsNumber > max.max / 2 ? 2 : 0
  document.querySelector('output[for=min]').value = '$' + min.value
  document.querySelector('output[for=max]').value = '$' + max.value
}

function toggleFilters(open) {
  const panel = document.querySelector('#filters')
  panel.classList.toggle('collapsed', !open)
  panel.inert = !open
  toggle.setAttribute('aria-expanded', open)
  toggle.innerHTML = icon('filter') + (open ? 'Hide Filters' : 'Show Filters')
}

toggle.onclick = () => toggleFilters(toggle.getAttribute('aria-expanded') !== 'true')
form.oninput = (event) => {
  const input = event.target
  if (input.type === 'checkbox') {
    for (const box of form.querySelectorAll('input:checked')) {
      if (box !== input) box.checked = false
    }
  }
  if (min.valueAsNumber > max.valueAsNumber) input.value = input === min ? max.value : min.value
  render()
}

function clearCategory() {
  category = ''
  history.replaceState(null, '', 'catalog.html')
  render()
}

form.querySelector('button').onclick = () => {
  form.reset()
  search.value = ''
  sort.value = ''
  clearCategory()
}
categoryButton.onclick = clearCategory
search.oninput = render
search.form.onsubmit = (event) => {
  event.preventDefault()
  search.blur()
  document.querySelector('.search').classList.remove('open')
  document.querySelector('#search-toggle').setAttribute('aria-expanded', 'false')
  render()
}
sort.onchange = render
grid.onclick = (event) => {
  const button = event.target.closest('button[data-id]')
  if (!button) return
  const id = Number(button.dataset.id)
  addProduct(id)
  button.innerHTML = buttonLabel(id)
}
toggleFilters(true)
render()
