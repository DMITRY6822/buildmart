import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
if (!existsSync('.env')) {
  const secret = () => randomBytes(32).toString('hex')
  const password = secret()
  writeFileSync(
    '.env',
    readFileSync('.env.example', 'utf8')
      .replace('CHANGE_ME', password)
      .replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + password)
      .replace('JWT_SECRET=', 'JWT_SECRET=' + secret())
      .replace('ADMIN_PASSWORD=', 'ADMIN_PASSWORD=' + secret()),
    { flag: 'wx', mode: 0o600 },
  )
}
console.log('Local .env ready')
