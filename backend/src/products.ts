import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  Patch,
  Delete,
  Query,
  Res,
  ParseIntPipe,
  NotFoundException,
  BadRequestException,
  HttpCode,
} from '@nestjs/common'
import {
  ApiProperty as Field,
  ApiPropertyOptional as Optional,
  ApiTags,
  PartialType,
  ApiOkResponse,
} from '@nestjs/swagger'
import {
  IsNumber,
  IsString,
  IsIn,
  Min,
  Max,
  IsInt,
  IsOptional,
  IsUrl,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  MaxLength,
  Matches,
  IsBoolean,
  IsObject,
} from 'class-validator'
import { Type } from 'class-transformer'
import { DataSource } from 'typeorm'
import { randomUUID } from 'node:crypto'
import { Product } from './entities'
import { Access } from './auth'
import { CatalogCache } from './cache'

class ProductInput {
  @Field({ example: 'Paint' }) @IsString() @Matches(/\S/) @MaxLength(200) title: string
  @Field({ example: 'Exterior paint' }) @IsString() @Matches(/\S/) description: string
  @Field({ example: 25.99 }) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(99999999) price: number
  @Field({ example: 4.5 }) @IsNumber() @Min(0) @Max(5) rating: number
  @Field({ example: 20 }) @IsInt() @Min(0) @Max(2147483647) stock_quantity: number
  @Field({
    type: [String],
    minItems: 3,
    example: ['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg'],
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMinSize(3)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { each: true })
  images: string[]
  @Optional() @IsOptional() @IsString() category?: string
  @Optional() @IsOptional() @IsObject() specs?: Record<string, string>
  @Optional() @IsOptional() @IsBoolean() featured?: boolean
}
class UpdateProduct extends PartialType(ProductInput, { skipNullProperties: false }) {}
class CatalogQuery {
  @Optional({ default: 1 }) @Type(() => Number) @Min(1) @Max(1000000) @IsInt() page: number = 1
  @Optional({ default: 12 }) @Type(() => Number) @Min(1) @Max(100) @IsInt() limit: number = 12
  @Optional() @IsOptional() @IsString() @MaxLength(200) search?: string
  @Optional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) min_price?: number
  @Optional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) max_price?: number
  @Optional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(5) min_rating?: number
  @Optional({ enum: ['price', 'title'] }) @IsOptional() @IsIn(['price', 'title']) sort_by?: 'price' | 'title'
  @Optional({ enum: ['asc', 'desc'] }) @IsIn(['asc', 'desc']) order: 'asc' | 'desc' = 'asc'
  @Optional() @IsOptional() @IsString() category?: string
  @Optional() @IsOptional() @IsIn(['true', 'false']) featured?: string
  @Optional() @IsOptional() @IsIn(['true']) top_rated?: string
  @Optional() @IsOptional() @IsString() sku?: string
  @Optional() @IsOptional() @IsString() exclude?: string
}
@ApiTags('Products')
@Controller()
export class ProductsController {
  constructor(
    private db: DataSource,
    private cache: CatalogCache,
  ) {}
  private get products() {
    return this.db.getRepository(Product)
  }
  @Get('categories')
  async categories() {
    return this.products
      .createQueryBuilder('p')
      .select('DISTINCT p.category', 'name')
      .orderBy('name')
      .getRawMany()
  }
  @Get('products')
  @ApiOkResponse({
    description: 'items + meta (total_items, total_pages, current_page, limit). X-Cache: HIT / MISS',
  })
  async list(
    @Query() q: CatalogQuery,
    @Res({ passthrough: true }) res: { setHeader: (k: string, v: string) => void },
  ) {
    if (q.min_price !== undefined && q.max_price !== undefined && q.min_price > q.max_price)
      throw new BadRequestException()
    const { hit, page } = await this.cache.read(q, async () => {
      const b = this.products.createQueryBuilder('p')
      if (q.search)
        b.andWhere('(p.title ILIKE :s OR p.description ILIKE :s)', {
          s: '%' + q.search.replace(/[\\%_]/g, '\\$&') + '%',
        })
      if (q.min_price !== undefined) b.andWhere('p.price >= :min', { min: q.min_price })
      if (q.max_price !== undefined) b.andWhere('p.price <= :max', { max: q.max_price })
      if (q.min_rating !== undefined) b.andWhere('p.rating >= :rating', { rating: q.min_rating })
      if (q.category) b.andWhere('p.category = :category', { category: q.category })
      if (q.featured) b.andWhere('p.featured = :f', { f: q.featured === 'true' })
      if (q.sku) b.andWhere('p.sku IN (:...skus)', { skus: q.sku.split(',') })
      if (q.exclude) b.andWhere('p.sku != :exclude', { exclude: q.exclude })
      if (q.top_rated) b.orderBy('p.rating', 'DESC')
      else if (q.sort_by) b.orderBy('p.' + q.sort_by, q.order === 'asc' ? 'ASC' : 'DESC')
      const [items, total_items] = await b
        .addOrderBy('p.id', 'ASC')
        .skip((q.page - 1) * q.limit)
        .take(q.limit)
        .getManyAndCount()
      return {
        items,
        meta: {
          total_items,
          total_pages: Math.ceil(total_items / q.limit),
          current_page: q.page,
          limit: q.limit,
        },
      }
    })
    res.setHeader('X-Cache', hit ? 'HIT' : 'MISS')
    return page
  }
  @Get('products/:id')
  async one(@Param('id', ParseIntPipe) id: number) {
    const p = await this.products.findOneBy({ id })
    if (!p) throw new NotFoundException()
    return p
  }
  @Access('admin')
  @Post('products')
  async create(@Body() body: ProductInput) {
    if (Object.values(body).includes(null)) throw new BadRequestException()
    const product = await this.products.save({
      ...body,
      sku: randomUUID(),
      category: body.category || 'Other',
    })
    await this.cache.invalidate()
    return product
  }
  @Access('admin')
  @Patch('products/:id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateProduct) {
    if (!Object.keys(body).length || Object.values(body).includes(null)) throw new BadRequestException()
    if (!(await this.products.update(id, body)).affected) throw new NotFoundException()
    await this.cache.invalidate()
    return this.one(id)
  }
  @Access('admin')
  @Delete('products/:id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.products.delete(id)).affected) throw new NotFoundException()
    await this.cache.invalidate()
  }
}
