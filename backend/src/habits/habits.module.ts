import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HabitCheck } from './habit-check.entity.js';
import { Habit } from './habit.entity.js';
import { HabitsController } from './habits.controller.js';
import { HabitsService } from './habits.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Habit, HabitCheck])],
  controllers: [HabitsController],
  providers: [HabitsService],
})
export class HabitsModule {}
