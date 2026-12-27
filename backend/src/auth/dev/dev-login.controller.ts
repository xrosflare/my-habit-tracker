import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { Public, SignInService } from '@nestjs/authentication';
import {
  toUserResponse,
  type UserResponse,
} from '../../users/user.response.js';
import { UsersService } from '../../users/users.service.js';
import { devLoginSchema, type DevLoginDto } from './dev-login.schemas.js';
import { DEV_USERS, findDevUser } from './dev-users.js';

/** Entrada do modo DEV: escolher um usuário fictício, sem senha e sem a Central. */
@Controller('auth/dev')
export class DevLoginController {
  constructor(
    private readonly users: UsersService,
    private readonly signIn: SignInService,
  ) {}

  @Public()
  @Get('users')
  list(): UserResponse[] {
    return DEV_USERS.map(toUserResponse);
  }

  @Public()
  @Post('login')
  @HttpCode(204)
  async login(
    @Body({ schema: devLoginSchema }) { userId }: DevLoginDto,
  ): Promise<void> {
    const user = findDevUser(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado');
    await this.users.saveOnLogin(user);
    await this.signIn.signIn(user.id, { method: 'dev' });
  }
}
