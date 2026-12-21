import 'reflect-metadata'
import { Module, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { JwtModule } from '@nestjs/jwt'
import { TypeOrmModule } from '@nestjs/typeorm'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { DataSource } from 'typeorm'
import { options, storefront, initialize } from './database'
import { AuthController, RoleGuard } from './auth'
import { ProductsController } from './products'
import { CatalogCache } from './cache'
import { CartController } from './cart'

@Module({
  imports: [
    TypeOrmModule.forRoot(options),
    JwtModule.register({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '2h' } }),
  ],
  controllers: [AuthController, ProductsController, CartController],
  providers: [RoleGuard, CatalogCache],
})
class AppModule {}
async function bootstrap() {
  if (!process.env.DATABASE_URL || !process.env.REDIS_URL || (process.env.JWT_SECRET?.length || 0) < 32)
    throw Error('Set DATABASE_URL, REDIS_URL and JWT_SECRET (32+ characters)')
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.enableShutdownHooks()
  app.setGlobalPrefix('api')
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }))
  app.enableCors({
    origin: (
      process.env.STOREFRONT_ORIGIN ||
      process.env.RENDER_EXTERNAL_URL ||
      'http://127.0.0.1:8130'
    ).split(','),
    exposedHeaders: ['X-Cache'],
  })
  app.useStaticAssets(storefront)
  const config = new DocumentBuilder()
    .setTitle('BuildMart API')
    .setVersion('2.0')
    .setDescription(
      'Register or login, then paste access_token into Authorize. Cart item IDs come from GET /api/cart.',
    )
    .addBearerAuth()
    .build()
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config))
  const cache = app.get(CatalogCache)
  await cache.ready()
  await initialize(
    app.get(DataSource),
    Boolean(process.env.CLOUDINARY_URL) && process.env.UPLOAD_ON_START === 'true',
  )
  await cache.invalidate()
  await app.listen(Number(process.env.PORT || 3000), '0.0.0.0')
}
bootstrap().catch((e) => {
  console.error('Startup failed', e.code || e.name)
  process.exit(1)
})
