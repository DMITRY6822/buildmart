import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  Patch,
  Delete,
  Query,
  Req,
  ParseUUIDPipe,
  ParseIntPipe,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Headers,
  DefaultValuePipe,
} from '@nestjs/common'
import { ApiProperty, ApiTags, ApiHeader } from '@nestjs/swagger'
import { IsInt, Min, Max, IsString, MaxLength, Matches, IsIn } from 'class-validator'
import { DataSource, EntityManager } from 'typeorm'
import { createHash } from 'node:crypto'
import { Cart, CartItem, Product, PromoCode, Order } from './entities'
import { Access, Session } from './auth'
import { CatalogCache } from './cache'

class Quantity {
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) @Max(999) quantity: number
}
class AddItem extends Quantity {
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) product_id: number
}
class Promo {
  @ApiProperty({ example: 'SAVE10' }) @IsString() @Matches(/\S/) @MaxLength(32) code: string
}
class Checkout {
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) address: string
  @ApiProperty() @IsString() @Matches(/^[a-f0-9]{64}$/) quoteId: string
}
class Status {
  @ApiProperty() @IsIn(['pending', 'processing', 'shipped', 'completed', 'cancelled']) status: string
}
const receipt = (o: Order) => ({
  ...o.receipt,
  documentId: o.id,
  createdAt: o.created_at,
  address: o.address,
  orderStatus: o.status,
})

@ApiTags('Cart & Orders')
@Access('customer')
@Controller()
export class CartController {
  constructor(
    private db: DataSource,
    private cache: CatalogCache,
  ) {}
  // Lock the owner's cart for the whole operation, including the final price calculation.
  private run<T>(req: Session, action: (m: EntityManager, c: Cart) => Promise<T>) {
    return this.db.transaction(async (m) => {
      const cart = await m.findOneOrFail(Cart, {
        where: { user_id: req.user.id },
        lock: { mode: 'pessimistic_write' },
      })
      return action(m, cart)
    })
  }
  private async quote(m: EntityManager, cart: Cart) {
    const rows = await m.find(CartItem, {
      where: { cart_id: cart.id },
      relations: { product: true },
      order: { product_id: 'ASC' },
    })
    if (!rows.length && cart.promo_id) {
      cart.promo_id = null
      await m.save(cart)
    }
    const promo = cart.promo_id ? await m.findOneBy(PromoCode, { id: cart.promo_id, is_active: true }) : null
    const items = rows.map(({ id, quantity, product: p }) => {
      const priceCents = Math.round(p.price * 100)
      return {
        id,
        product_id: p.id,
        sku: p.sku,
        name: p.title,
        quantity,
        stock: p.stock_quantity,
        category: p.category,
        imageUrl: p.images[0],
        priceCents,
        lineTotalCents: priceCents * quantity,
      }
    })
    const subtotalCents = items.reduce((sum, i) => sum + i.lineTotalCents, 0)
    if (!Number.isSafeInteger(subtotalCents * 100)) throw new BadRequestException()
    const discountCents = Math.round((subtotalCents * (promo?.discount_percentage ?? 0)) / 100)
    const totalCents = subtotalCents - discountCents,
      promoCode = promo?.code || ''
    const quoteId = createHash('sha256')
      .update(JSON.stringify([items.map((i) => [i.id, i.quantity, i.priceCents]), promoCode, totalCents]))
      .digest('hex')
    return {
      items,
      subtotalCents,
      discountCents,
      totalCents,
      promoCode,
      quoteId,
      subtotal: subtotalCents / 100,
      discount: discountCents / 100,
      total: totalCents / 100,
    }
  }
  @Get('cart') get(@Req() r: Session) {
    return this.run(r, (m, c) => this.quote(m, c))
  }
  @Post('cart/items') add(@Req() r: Session, @Body() b: AddItem) {
    return this.run(r, async (m, c) => {
      const product = await m.findOne(Product, {
        where: { id: b.product_id },
        lock: { mode: 'pessimistic_read' },
      })
      if (!product) throw new NotFoundException()
      const where = { cart_id: c.id, product_id: b.product_id }
      const item = await m.findOneBy(CartItem, where)
      const quantity = (item?.quantity || 0) + b.quantity
      if (quantity > 999 || quantity > product.stock_quantity)
        throw new ConflictException('Insufficient stock')
      await m.save(CartItem, { ...where, id: item?.id, quantity })
      return this.quote(m, c)
    })
  }
  @Patch('cart/items/:id') change(
    @Req() r: Session,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: Quantity,
  ) {
    return this.run(r, async (m, c) => {
      const item = await m.findOne(CartItem, { where: { id, cart_id: c.id }, relations: { product: true } })
      if (!item) throw new NotFoundException()
      if (item.product.stock_quantity < b.quantity) throw new ConflictException('Insufficient stock')
      await m.update(CartItem, id, { quantity: b.quantity })
      return this.quote(m, c)
    })
  }
  @Delete('cart/items/:id') remove(@Req() r: Session, @Param('id', ParseIntPipe) id: number) {
    return this.run(r, async (m, c) => {
      if (!(await m.delete(CartItem, { id, cart_id: c.id })).affected) throw new NotFoundException()
      return this.quote(m, c)
    })
  }
  @Post('cart/apply-promo') apply(@Req() r: Session, @Body() b: Promo) {
    return this.run(r, async (m, c) => {
      const promo = await m.findOneBy(PromoCode, { code: b.code.trim().toUpperCase(), is_active: true })
      if (!promo || !(await m.existsBy(CartItem, { cart_id: c.id })))
        throw new BadRequestException('Invalid promo or empty cart')
      c.promo_id = promo.id
      await m.save(c)
      return this.quote(m, c)
    })
  }
  @Delete('cart/promo') reset(@Req() r: Session) {
    return this.run(r, async (m, c) => {
      c.promo_id = null
      await m.save(c)
      return this.quote(m, c)
    })
  }
  @Post('orders')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async place(@Req() r: Session, @Headers('idempotency-key') key: string, @Body() b: Checkout) {
    if (!key || !/^[-\w.]{1,128}$/.test(key)) throw new BadRequestException()
    const data = await this.run(r, async (m, c) => {
      const where = { user_id: c.user_id, request_key: key }
      const existing = await m.findOneBy(Order, where)
      if (existing) {
        if (existing.receipt.quoteId !== b.quoteId || existing.address !== b.address.trim())
          throw new ConflictException({ code: 'KEY_REUSED' })
        return receipt(existing)
      }
      await m.query(
        'SELECT p.id FROM products p JOIN cart_items i ON i.product_id=p.id WHERE i.cart_id=$1 ORDER BY p.id FOR UPDATE OF p',
        [c.id],
      )
      const quote = await this.quote(m, c)
      if (!quote.items.length) throw new BadRequestException('Empty cart')
      if (quote.items.some((i) => i.stock < i.quantity))
        throw new ConflictException({ code: 'STOCK_CHANGED' })
      if (quote.quoteId !== b.quoteId) throw new ConflictException({ code: 'QUOTE_CHANGED', quote })
      for (const i of quote.items)
        await m.decrement(Product, { id: i.product_id }, 'stock_quantity', i.quantity)
      const order = await m.save(Order, {
        ...where,
        status: 'pending',
        address: b.address.trim(),
        receipt: quote,
      })
      await m.delete(CartItem, { cart_id: c.id })
      c.promo_id = null
      await m.save(c)
      return receipt(order)
    })
    await this.cache.invalidate()
    return { data }
  }
  @Get('orders/me') async history(
    @Req() r: Session,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('pageSize', new DefaultValuePipe(5), ParseIntPipe) pageSize: number,
  ) {
    if (page < 1 || pageSize < 1 || pageSize > 100) throw new BadRequestException()
    const [rows, total] = await this.db.manager.findAndCount(Order, {
      where: { user_id: r.user.id },
      order: { created_at: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    })
    return {
      data: rows.map(receipt),
      meta: { pagination: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) } },
    }
  }
  @Access('admin') @Patch('orders/:id') async status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: Status,
  ) {
    if (!(await this.db.manager.update(Order, id, { status: b.status })).affected)
      throw new NotFoundException()
    return b
  }
}
