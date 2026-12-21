import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Unique,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
@Entity('users')
export class User {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true }) email: string
  @Column() username: string
  @Column({ select: false }) password_hash: string
  @Column({ default: 'customer' }) role: 'customer' | 'admin'
  @CreateDateColumn() created_at: Date
}
@Entity('products')
export class Product {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true }) sku: string
  @Column() title: string
  @Column('text') description: string
  @Column('numeric', { precision: 10, scale: 2, transformer: { to: (n: number) => n, from: Number } })
  price: number
  @Column('float') rating: number
  @Column('text', { array: true }) images: string[]
  @Column() stock_quantity: number
  @Column() category: string
  @Column('jsonb') specs: Record<string, string>
  @Column() featured: boolean
  @CreateDateColumn() created_at: Date
}
@Entity('promo_codes')
export class PromoCode {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true }) code: string
  @Column() discount_percentage: number
  @Column() is_active: boolean
}
@Entity('carts')
export class Cart {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true }) user_id: number
  @Column('integer', { nullable: true }) promo_id: number | null
}
@Entity('cart_items')
@Unique(['cart_id', 'product_id'])
export class CartItem {
  @PrimaryGeneratedColumn() id: number
  @Column() cart_id: number
  @Column() product_id: number
  @ManyToOne(() => Product, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'product_id' }) product: Product
  @Column() quantity: number
}
@Entity('orders')
@Unique(['user_id', 'request_key'])
export class Order {
  @PrimaryGeneratedColumn('uuid') id: string
  @Column() user_id: number
  @Column() request_key: string
  @Column() address: string
  @Column() status: string
  @Column('jsonb') receipt: Record<string, any>
  @CreateDateColumn() created_at: Date
}
export const entities = [User, Product, PromoCode, Cart, CartItem, Order]
