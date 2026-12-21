import {
  Body,
  Controller,
  Post,
  Get,
  Req,
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ConflictException,
  UseGuards,
  applyDecorators,
  SetMetadata,
  BadRequestException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger'
import { IsEmail, IsString, MaxLength, MinLength, IsOptional, Matches } from 'class-validator'
import { DataSource } from 'typeorm'
import { compare, hash } from 'bcryptjs'
import { User, Cart } from './entities'

class Credentials {
  @ApiProperty({ example: 'buyer@example.com' }) @IsEmail() @MaxLength(254) email: string
  @ApiProperty({ minLength: 6 }) @IsString() @MinLength(6) @MaxLength(72) password: string
}
class Registration extends Credentials {
  @ApiPropertyOptional() @IsOptional() @IsString() @Matches(/\S/) @MaxLength(60) username?: string
}
export type Session = { user: User }
@Injectable()
export class RoleGuard implements CanActivate {
  constructor(
    private db: DataSource,
    private jwt: JwtService,
    private reflector: Reflector,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest()
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) throw new UnauthorizedException()
    let id: number
    try {
      id = this.jwt.verify(token).sub
    } catch {
      throw new UnauthorizedException()
    }
    if (!Number.isInteger(id)) throw new UnauthorizedException()
    const user = await this.db.manager.findOneBy(User, { id })
    if (!user) throw new UnauthorizedException()
    req.user = user
    const role = this.reflector.getAllAndOverride('role', [ctx.getHandler(), ctx.getClass()])
    return !role || role === user.role
  }
}
export const Access = (role?: 'admin' | 'customer') =>
  applyDecorators(ApiBearerAuth(), SetMetadata('role', role), UseGuards(RoleGuard))
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private db: DataSource,
    private jwt: JwtService,
  ) {}
  private issue(user: User) {
    const { id, email, role, username } = user
    return { access_token: this.jwt.sign({ sub: id, role }), user: { id, email, role, username } }
  }
  @Post('register')
  async register(@Body() body: Registration) {
    if (Buffer.byteLength(body.password) > 72) throw new BadRequestException()
    const email = body.email.toLowerCase(),
      password_hash = await hash(body.password, 12)
    try {
      return await this.db.transaction(async (m) => {
        const user = await m.save(User, {
          email,
          password_hash,
          username: body.username?.trim() || email.split('@')[0],
          role: 'customer',
        })
        await m.insert(Cart, { user_id: user.id })
        return this.issue(user)
      })
    } catch (e: any) {
      if (e.code === '23505') throw new ConflictException('Email already registered')
      throw e
    }
  }
  @Post('login')
  async login(@Body() body: Credentials) {
    const user = await this.db
      .getRepository(User)
      .createQueryBuilder('u')
      .addSelect('u.password_hash')
      .where('u.email=:email', { email: body.email.toLowerCase() })
      .getOne()
    if (!user || Buffer.byteLength(body.password) > 72 || !(await compare(body.password, user.password_hash)))
      throw new UnauthorizedException()
    return this.issue(user)
  }
  @Access() @Get('me') me(@Req() req: Session) {
    return req.user
  }
}
