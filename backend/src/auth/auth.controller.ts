import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { User } from '../users/user.entity.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { devLoginSchema, type DevLoginDto } from './auth.schemas.js';
import { AuthService, type AuthOptions } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Usuários que a tela de entrada pode oferecer. */
  @Public()
  @Get('options')
  options(): Promise<AuthOptions> {
    return this.auth.options();
  }

  /** Entra como um dos usuários de desenvolvimento (só com DEV_LOGIN_ENABLED=true). */
  @Public()
  @Post('dev-login')
  @HttpCode(200)
  devLogin(
    @Body({ schema: devLoginSchema }) body: DevLoginDto,
  ): Promise<UserResponse> {
    return this.auth.devLogin(body.userId);
  }

  /**
   * Encerra a sessão deste navegador. Pública para que sair com a sessão já
   * vencida também responda 204 (e apague o cookie que sobrou).
   */
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(): Promise<void> {
    return this.auth.logout();
  }

  /** Dados do usuário da sessão. */
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }
}
