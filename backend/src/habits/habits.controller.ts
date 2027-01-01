import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { idParam } from '../common/schemas.js';
import { User } from '../users/user.entity.js';
import type {
  HabitCheckResponse,
  HabitHistoryResponse,
  HabitResponse,
} from './habit.response.js';
import {
  checkDateParam,
  checksQuerySchema,
  createHabitSchema,
  updateHabitSchema,
  type ChecksQuery,
  type CreateHabitDto,
  type UpdateHabitDto,
} from './habits.schemas.js';
import { HabitsService } from './habits.service.js';

/** Hábitos de quem está na sessão: o serviço filtra tudo pelo dono. */
@Can.Anyone()
@Controller('habits')
export class HabitsController {
  constructor(private readonly habits: HabitsService) {}

  /** Os ativos e os arquivados (`archivedAt`): quem separa é a tela. */
  @Get()
  findAll(@CurrentUser() user: User): Promise<HabitResponse[]> {
    return this.habits.findAll(user.id);
  }

  /** Data de criação e dias feitos por mês de cada hábito (visão do ano). */
  @Get('history')
  findHistory(@CurrentUser() user: User): Promise<HabitHistoryResponse[]> {
    return this.habits.findHistory(user.id);
  }

  /** Dias marcados entre `from` e `to` (`AAAA-MM-DD`), de todos os hábitos. */
  @Get('checks')
  findChecks(
    @CurrentUser() user: User,
    @Query({ schema: checksQuerySchema }) query: ChecksQuery,
  ): Promise<HabitCheckResponse[]> {
    return this.habits.findChecks(user.id, query);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createHabitSchema }) body: CreateHabitDto,
  ): Promise<HabitResponse> {
    return this.habits.create(user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: updateHabitSchema }) body: UpdateHabitDto,
  ): Promise<HabitResponse> {
    return this.habits.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.habits.remove(user.id, id);
  }

  /** Arquiva: sai das telas do dia a dia, sem perder nada. */
  @Put(':id/archive')
  @HttpCode(204)
  archive(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.habits.archive(user.id, id);
  }

  @Delete(':id/archive')
  @HttpCode(204)
  unarchive(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.habits.unarchive(user.id, id);
  }

  @Put(':id/checks/:date')
  @HttpCode(204)
  check(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('date', { schema: checkDateParam }) date: string,
  ): Promise<void> {
    return this.habits.check(user.id, id, date);
  }

  @Delete(':id/checks/:date')
  @HttpCode(204)
  uncheck(
    @CurrentUser() user: User,
    @Param('id', { schema: idParam }) id: string,
    @Param('date', { schema: checkDateParam }) date: string,
  ): Promise<void> {
    return this.habits.uncheck(user.id, id, date);
  }
}
