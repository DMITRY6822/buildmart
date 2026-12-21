import { Injectable, OnModuleDestroy } from '@nestjs/common'
import Redis from 'ioredis'
import { createHash, randomUUID } from 'node:crypto'
@Injectable()
export class CatalogCache implements OnModuleDestroy {
  private client = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: 2 })
  private ttl = Number(process.env.CACHE_TTL || 90)
  private generation = 'buildmart:catalog:version'
  async ready() {
    await this.client.ping()
  }
  async read(params: object, fetchPage: () => Promise<any>) {
    let version = await this.client.get(this.generation)
    if (!version) {
      await this.client.set(this.generation, randomUUID(), 'NX')
      version = await this.client.get(this.generation)
    }
    const query = JSON.stringify(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)))
    const key = 'buildmart:catalog:' + version + ':' + createHash('sha256').update(query).digest('hex')
    const hit = await this.client.get(key)
    if (hit) return { hit: true, page: JSON.parse(hit) }
    const page = await fetchPage()
    await this.client.set(key, JSON.stringify(page), 'EX', this.ttl)
    return { hit: false, page }
  }
  // Late readers can only populate the old generation, which expires automatically.
  async invalidate() {
    await this.client.set(this.generation, randomUUID())
  }
  onModuleDestroy() {
    this.client.disconnect()
  }
}
