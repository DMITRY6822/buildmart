import { MigrationInterface, QueryRunner } from 'typeorm'
export class BuildMartInitial1797894000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
 CREATE TABLE users(id serial PRIMARY KEY,email varchar UNIQUE NOT NULL,username varchar NOT NULL,password_hash varchar NOT NULL,role varchar NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),created_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE products(id serial PRIMARY KEY,sku varchar UNIQUE NOT NULL,title varchar NOT NULL,description text NOT NULL,price numeric(10,2) NOT NULL CHECK(price>=0),rating double precision NOT NULL CHECK(rating BETWEEN 0 AND 5),images text[] NOT NULL CHECK(cardinality(images)>=3),stock_quantity integer NOT NULL CHECK(stock_quantity>=0),category varchar NOT NULL,specs jsonb NOT NULL DEFAULT '{}',featured boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE promo_codes(id serial PRIMARY KEY,code varchar UNIQUE NOT NULL,discount_percentage integer NOT NULL CHECK(discount_percentage BETWEEN 1 AND 100),is_active boolean NOT NULL DEFAULT true);
 INSERT INTO promo_codes(code,discount_percentage) VALUES ('SAVE10',10);
 CREATE TABLE carts(id serial PRIMARY KEY,user_id integer NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,promo_id integer REFERENCES promo_codes ON DELETE SET NULL);
 CREATE TABLE cart_items(id serial PRIMARY KEY,cart_id integer NOT NULL REFERENCES carts ON DELETE CASCADE,product_id integer NOT NULL REFERENCES products ON DELETE CASCADE,quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 999),UNIQUE(cart_id,product_id));
 CREATE INDEX by_product ON cart_items(product_id);
 CREATE TABLE orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id integer NOT NULL REFERENCES users,request_key varchar NOT NULL,address varchar NOT NULL,status varchar NOT NULL,receipt jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,request_key));
 CREATE TABLE seed_state(id integer PRIMARY KEY);
 `)
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE seed_state, orders, cart_items, carts, promo_codes, products, users')
  }
}
