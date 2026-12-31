import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExcusesController } from './excuses.controller.js';
import { ExcusesService } from './excuses.service.js';
import { HabitCheck } from './habit-check.entity.js';
import { HabitExcuse } from './habit-excuse.entity.js';
import { Habit } from './habit.entity.js';
import { HabitsController } from './habits.controller.js';
import { HabitsService } from './habits.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Habit, HabitCheck, HabitExcuse])],
  controllers: [HabitsController, ExcusesController],
  providers: [HabitsService, ExcusesService],
})
export class HabitsModule {}
