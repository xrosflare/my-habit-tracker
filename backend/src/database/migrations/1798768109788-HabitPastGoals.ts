import { MigrationInterface, QueryRunner } from 'typeorm';

export class HabitPastGoals1798768109788 implements MigrationInterface {
  name = 'HabitPastGoals1798768109788';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "habit_past_goals" ("habit_id" uuid NOT NULL, "to_date" date NOT NULL, "weekly_goal" smallint NOT NULL, CONSTRAINT "ck_habit_past_goals_weekly_goal" CHECK ("weekly_goal" BETWEEN 1 AND 7), CONSTRAINT "PK_dd70e99e5b5e5846f701fe33279" PRIMARY KEY ("habit_id", "to_date"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "habit_past_goals" ADD CONSTRAINT "FK_8d184448dd0715b85d563067408" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "habit_past_goals" DROP CONSTRAINT "FK_8d184448dd0715b85d563067408"`,
    );
    await queryRunner.query(`DROP TABLE "habit_past_goals"`);
  }
}
