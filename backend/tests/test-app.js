const { mkdtemp, mkdir, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')

module.exports = async function testApp(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'buildmart-api-'))
  process.env.DATABASE_FILENAME = path.join(directory, 'test.db')
  await mkdir(path.join(directory, 'uploads'))
  const { createStrapi } = require('@strapi/strapi')
  const app = createStrapi()
  app.dirs.static.public = directory
  t.after(async () => {
    await app.destroy()
    await rm(directory, { recursive: true, force: true })
  })
  await app.load()
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + app.server.httpServer.address().port
  async function send(route, { method = 'GET', token, body, status = 200, idempotencyKey } = {}) {
    const headers = { 'Content-Type': 'application/json' }
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
    if (token) headers.Authorization = 'Bearer ' + token
    const response = await fetch(origin + route, { method, headers, body: JSON.stringify(body) })
    // Strapi can return plain text for unsupported HTTP methods.
    const json = response.headers.get('content-type')?.includes('json') ? await response.json() : {}
    const expected = Array.isArray(status) ? status : [status]
    assert.ok(
      expected.includes(response.status),
      method + ' ' + route + ' ' + response.status + ' ' + (json.error?.message ?? ''),
    )
    return json
  }
  return { app, request: (route, options) => send('/api' + route, options), adminRequest: send }
}
