import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { idParam } from '../common/schemas.js';
import { User } from '../users/user.entity.js';
import {
  excuseSchema,
  swapsSchema,
  type ExcuseDto,
  type SwapsDto,
} from './excuses.schemas.js';
import { ExcusesService } from './excuses.service.js';
import type { HabitExcuseResponse } from './habit.response.js';

/** Justificativas dos hábitos de quem está na sessão: o serviço filtra tudo pelo dono. */
@Can.Anyone()
@Controller('habits')
export class ExcusesController {
  constructor(private readonly excuses: ExcusesService) {}

  @Get('excuses')
  findAll(@CurrentUser() user: User): Promise<HabitExcuseResponse[]> {
    return this.excuses.findAll(user.id);
  }

  @Post(':id/excuses')
  create(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: excuseSchema }) body: ExcuseDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.create(user.id, id, body);
  }

  @Put(':id/excuses/:excuseId')
  update(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('excuseId', { schema: idParam }) excuseId: string,
    @Body({ schema: excuseSchema }) body: ExcuseDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.update(user.id, id, excuseId, body);
  }

  /** O que foi feito no lugar, em dias da justificativa. */
  @Put(':id/excuses/:excuseId/swaps')
  setSwaps(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('excuseId', { schema: idParam }) excuseId: string,
    @Body({ schema: swapsSchema }) body: SwapsDto,
  ): Promise<HabitExcuseResponse> {
    return this.excuses.setSwaps(user.id, id, excuseId, body);
  }

  @Delete(':id/excuses/:excuseId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('excuseId', { schema: idParam }) excuseId: string,
  ): Promise<void> {
    return this.excuses.remove(user.id, id, excuseId);
  }
}
