import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  Redirect,
} from '@nestjs/common';
import {
  Authenticate,
  CurrentSession,
  CurrentUser,
  Public,
  type SessionRecord,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { SkipThrottle } from '@nestjs/throttler';
import { User } from '../users/user.entity.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import {
  backchannelLogoutSchema,
  type BackchannelLogoutDto,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

/** Entrada, sessão e saída, no contrato do INTEGRACAO.md da Central. */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Navegação: manda à Central, que pede a senha só se precisar. */
  @Public()
  @Get('oidc/central/login')
  @Redirect()
  login(@Query('redirectTo') redirectTo?: string): Promise<{ url: string }> {
    return this.auth.startLogin(redirectTo);
  }

  /** Navegação: a Central devolve a pessoa aqui, com um código de uso único. */
  @Public()
  @Get('oidc/central/callback')
  @Redirect()
  callback(@Query() query: Record<string, unknown>): Promise<{ url: string }> {
    return this.auth.finishLogin(query);
  }

  /**
   * A Central avisa que um login acabou. Pública, mas só o aviso assinado por
   * ela tem efeito. Fora do limite de requisições: uma saída em massa vem toda
   * do mesmo endereço.
   */
  @Public()
  @SkipThrottle()
  @Post('backchannel-logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  backchannelLogout(
    @Body({ schema: backchannelLogoutSchema }) body: BackchannelLogoutDto,
  ): Promise<void> {
    return this.auth.backchannelLogout(body.logout_token);
  }

  /**
   * Encerra a sessão deste navegador e diz para onde ir (a saída da Central).
   * Sessão opcional, para que sair com ela já vencida também funcione.
   */
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Post('logout')
  @HttpCode(200)
  logout(
    @CurrentSession() session: SessionRecord | null,
  ): Promise<{ redirectTo: string }> {
    return this.auth.logout(session);
  }

  /** Atalho do cabeçalho: o portal da Central. */
  @Public()
  @Get('central')
  @Redirect()
  central(): { url: string } {
    return { url: this.auth.centralUrl() };
  }

  /** Dados do usuário da sessão. */
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }
}
