import { listing, labels, escapeHtml as html, retry, skuFor, idFor } from './api.js'
import { addProduct } from './store.js'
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
  const link = 'product.html?id=' + encodeURIComponent(product.id)
  return `<article class="panel card">
    <a class="photo" href="${link}"><img src="${html(product.images[0])}" alt="${html(product.name)}"></a>
    <div class="card-content">
      <h3><a href="${link}">${html(product.name)}</a></h3>
      ${rating(product.rating)}
      <strong>${money(product.price)}</strong>
      <p>${html(product.category)}</p>
      <button class="primary" data-id="${html(product.id)}" ${product.stock ? '' : 'disabled'}>${product.stock ? buttonLabel(product.id) : 'Out of stock'}</button>
    </div>
  </article>`
}

const pages = document.querySelector('#pages')
const tag = document.querySelector('#tag')
const featured = document.querySelector('#featured')
const count = document.querySelector('#count')
const sortFields = {
  'name-asc': 'name:asc',
  'name-desc': 'name:desc',
  'price-asc': 'priceCents:asc',
  'price-desc': 'priceCents:desc',
  rating: 'rating:desc',
}
let controller
let timer

async function loadTags() {
  try {
    const tags = await labels('tags')
    for (const item of tags) tag.add(new Option(item.name, item.slug))
  } catch {
    tag.options[0].text = 'Retry loading tags'
    tag.onfocus = () => {
      tag.onfocus = null
      tag.options[0].text = 'All tags'
      loadTags()
    }
  }
}

async function render(page = 1) {
  clearTimeout(timer)
  controller?.abort()
  controller = new AbortController()
  const { signal } = controller
  const checked = form.querySelector('.checks input:checked')
  const query = { page, pageSize: 6 }
  if (search.value.trim()) query.q = search.value.trim()
  if (category) query.category = category
  if (min.valueAsNumber) query.minPriceCents = min.valueAsNumber * 100
  if (max.value !== max.max) query.maxPriceCents = max.valueAsNumber * 100
  if (checked) query.minRating = checked.value
  if (tag.value) query.tag = tag.value
  if (sort.value) query.sort = sortFields[sort.value] + ',sku:asc'

  categoryButton.hidden = !category
  categoryButton.textContent = (category || '') + ' ×'
  pages.hidden = true
  count.textContent = 'Loading…'
  grid.setAttribute('aria-busy', 'true')
  try {
    const { products, total, pageCount } = await listing(query, { featured: featured.checked, signal })
    if (signal.aborted) return
    count.textContent =
      'Showing ' +
      products.length +
      (pageCount > 1 ? ' of ' + total : '') +
      (total === 1 ? ' product' : ' products')
    grid.innerHTML = products.map(card).join('') || '<p class="notice">No products match your filters.</p>'
    pages.hidden = pageCount < 2
    pages.querySelector('span').textContent = 'Page ' + page + ' of ' + pageCount
    for (const [selector, target] of [
      ['#previous', page - 1],
      ['#next', page + 1],
    ]) {
      const button = pages.querySelector(selector)
      button.disabled = target < 1 || target > pageCount
      button.onclick = () => {
        render(target)
        document.querySelector('.toolbar').scrollIntoView()
      }
    }
  } catch {
    if (signal.aborted) return
    count.textContent = ''
    const notice = document.createElement('p')
    notice.className = 'notice'
    grid.replaceChildren(notice)
    retry(notice, () => render(page))
  } finally {
    if (!signal.aborted) grid.removeAttribute('aria-busy')
  }
}

function schedule() {
  clearTimeout(timer)
  controller?.abort()
  timer = setTimeout(() => render(), 220)
}

function updateRange() {
  const range = document.querySelector('.range')
  range.style.setProperty('--start', (min.value / max.max) * 100 + '%')
  range.style.setProperty('--end', (max.value / max.max) * 100 + '%')
  min.style.zIndex = min.valueAsNumber > max.max / 2 ? 2 : 0
  document.querySelector('output[for=min]').value = '$' + min.value
  document.querySelector('output[for=max]').value = '$' + max.value + (max.value === max.max ? '+' : '')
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
  if (input.matches('.checks input')) {
    for (const box of form.querySelectorAll('.checks input:checked')) {
      if (box !== input) box.checked = false
    }
  }
  if (min.valueAsNumber > max.valueAsNumber) input.value = input === min ? max.value : min.value
  updateRange()
  if (input.type === 'range') schedule()
  else render()
}

function clearCategory() {
  category = ''
  history.replaceState(null, '', 'catalog.html')
  render()
}

form.querySelector('.accent').onclick = () => {
  form.reset()
  updateRange()
  search.value = ''
  sort.value = ''
  clearCategory()
}
categoryButton.onclick = clearCategory
search.oninput = schedule
search.form.onsubmit = (event) => {
  event.preventDefault()
  search.blur()
  document.querySelector('.search').classList.remove('open')
  document.querySelector('#search-toggle').setAttribute('aria-expanded', 'false')
  render()
}
sort.onchange = () => render()
grid.onclick = (event) => {
  const button = event.target.closest('button[data-id]')
  if (!button) return
  const id = idFor(skuFor(button.dataset.id))
  addProduct(id)
  button.innerHTML = buttonLabel(id)
}
toggleFilters(true)
updateRange()
loadTags()
render()
