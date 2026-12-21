const { randomBytes } = require('node:crypto')
const { existsSync, readFileSync, writeFileSync } = require('node:fs')
const path = require('node:path')

const target = process.env.ENV_PATH || path.resolve(__dirname, '../.env')

if (existsSync(target)) {
  process.stdout.write('Файл .env уже существует. Настройки сохранены.\n')
} else {
  const template = readFileSync(path.resolve(__dirname, '../.env.example'), 'utf8')
  const settings = template.replace(/^([A-Z_]+)=$/gm, (_, name) => {
    const count = name === 'APP_KEYS' ? 4 : 1
    const keys = Array.from({ length: count }, () => randomBytes(32).toString('base64'))
    return name + '=' + keys.join(',')
  })
  writeFileSync(target, settings, { flag: 'wx', mode: 0o600 })
  process.stdout.write('Создан локальный файл .env с ключами Strapi.\n')
}
