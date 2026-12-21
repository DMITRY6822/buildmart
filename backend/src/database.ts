import { DataSource, DataSourceOptions } from 'typeorm'
import { hash } from 'bcryptjs'
import { join, basename } from 'node:path'
import { v2 as cloudinary } from 'cloudinary'
import { entities, Product, User } from './entities'
import { BuildMartInitial1797894000000 } from './migration'

export const storefront = join(__dirname, '../../storefront')
export const options: DataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL?.replace('sslmode=require', 'sslmode=verify-full'),
  entities,
  migrations: [BuildMartInitial1797894000000],
  migrationsRun: true,
  migrationsTableName: 'buildmart_migrations',
  synchronize: false,
}
export async function initialize(db: DataSource, upload = false) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, PUBLIC_URL } = process.env
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (ADMIN_PASSWORD.length < 12 || Buffer.byteLength(ADMIN_PASSWORD) > 72)
      throw Error('Use 12–72 bytes for ADMIN_PASSWORD')
    await db
      .createQueryBuilder()
      .insert()
      .into(User)
      .values({
        email: ADMIN_EMAIL.toLowerCase(),
        username: 'Admin',
        role: 'admin',
        password_hash: await hash(ADMIN_PASSWORD, 12),
      })
      .orIgnore()
      .execute()
  }
  const products = require(join(storefront, 'js/products.js')).products
  const existing = (await db.query('SELECT id FROM seed_state WHERE id=1')).length > 0
  if (existing && (!upload || (await db.query('SELECT id FROM seed_state WHERE id=2')).length)) return
  if (upload && !process.env.CLOUDINARY_URL) throw Error('Set CLOUDINARY_URL')
  const rows: Omit<Product, 'id' | 'created_at'>[] = []
  for (const item of products) {
    const images: string[] = []
    for (const path of item.images) {
      if (upload) {
        const media = await cloudinary.uploader.upload(join(storefront, path), {
          public_id: 'buildmart/' + basename(path, '.jpg'),
          overwrite: false,
        })
        images.push(media.secure_url)
      } else
        images.push(
          new URL(path, PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://127.0.0.1:8130').href,
        )
    }
    rows.push({
      sku: 'BM-' + String(item.id).padStart(3, '0'),
      title: item.name,
      description: item.description,
      images,
      category: item.category,
      specs: item.specs,
      price: item.price,
      rating: item.rating,
      stock_quantity: 50,
      featured: item.rating >= 4.5,
    })
  }
  await db.transaction(async (m) => {
    if (!existing) {
      const added = await m.query('INSERT INTO seed_state VALUES(1) ON CONFLICT DO NOTHING RETURNING id')
      if (added.length) await m.insert(Product, rows)
    } else if (upload)
      for (const row of rows) await m.update(Product, { sku: row.sku }, { images: row.images })
    if (upload) await m.query('INSERT INTO seed_state VALUES(2) ON CONFLICT DO NOTHING')
  })
}
if (require.main === module) {
  const db = new DataSource(options)
  db.initialize()
    .then(async () => {
      if (process.argv.includes('--upload')) await initialize(db, true)
      console.log('Database ready', await db.manager.count(Product), 'products')
    })
    .catch((e) => {
      console.error('Database setup failed', e.code || e.http_code || e.name)
      process.exitCode = 1
    })
    .finally(() => db.isInitialized && db.destroy())
}
