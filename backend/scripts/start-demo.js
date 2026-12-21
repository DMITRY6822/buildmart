const { appendFileSync, existsSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const seed = require('./seed')

async function startDemo() {
  if (!process.env.ENV_PATH || process.env.NODE_ENV === 'production') {
    throw new Error('Use this entry point only for the local Docker demo')
  }
  require('./setup-env')
  const { createStrapi } = require('@strapi/strapi')
  const app = createStrapi()
  const directory = path.dirname(process.env.ENV_PATH)
  const marker = path.join(directory, 'seeded')
  const database = app.config.get('database.connection.connection.filename')
  const firstRun = !existsSync(database) || !existsSync(marker)
  await app.load()
  if (firstRun) {
    await seed(app, ({ email, password }) => {
      appendFileSync(path.join(directory, 'demo-logins.txt'), email + ' ' + password + '\n', {
        mode: 0o600,
      })
    })
    writeFileSync(marker, 'ok\n')
    console.log(
      'Demo catalog ready. Run docker compose exec backend cat .tmp/demo-logins.txt to view logins.',
    )
  }
  await app.start()
}

startDemo().catch((error) => {
  console.error(error)
  process.exit(1)
})
