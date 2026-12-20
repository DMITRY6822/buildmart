const test = require('node:test')
const assert = require('node:assert/strict')

const server = 'http://' + process.env.HOST + ':' + process.env.PORT

test('Strapi запущен и отвечает на проверку состояния', async () => {
  const response = await fetch(server + '/_health')
  assert.equal(response.status, 204)
})

test('Сервер отдаёт страницу админки', async () => {
  const response = await fetch(server + '/admin/')
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /text\/html/)
  assert.match(await response.text(), /<script\b/i)
})

function checkOrigin(origin) {
  return fetch(server + '/api/auth/local', {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  })
}

test('CORS разрешает запросы с витрины', async () => {
  const origin = process.env.STOREFRONT_ORIGIN
  const response = await checkOrigin(origin)
  assert.equal(response.status, 204)
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
  assert.match(response.headers.get('access-control-allow-methods'), /\bPOST\b/)
  assert.match(response.headers.get('access-control-allow-headers'), /\bcontent-type\b/i)
})

test('CORS не разрешает посторонний источник', async () => {
  const response = await checkOrigin('https://other.example')
  assert.equal(response.headers.get('access-control-allow-origin'), null)
})
