import { MigrationInterface, QueryRunner } from 'typeorm';

export class HabitSwaps1798685310594 implements MigrationInterface {
  name = 'HabitSwaps1798685310594';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "habit_swaps" ("excuse_id" uuid NOT NULL, "date" date NOT NULL, "activity" character varying(60) NOT NULL, "other_habit_id" uuid, CONSTRAINT "PK_ec4602c45361eaa4fb107c538af" PRIMARY KEY ("excuse_id", "date"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "habit_swaps" ADD CONSTRAINT "FK_7b1accb3c5506102d395f4712c4" FOREIGN KEY ("excuse_id") REFERENCES "habit_excuses"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "habit_swaps" ADD CONSTRAINT "FK_6fa754c0fc90881a759884ded77" FOREIGN KEY ("other_habit_id") REFERENCES "habits"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "habit_swaps" DROP CONSTRAINT "FK_6fa754c0fc90881a759884ded77"`,
    );
    await queryRunner.query(
      `ALTER TABLE "habit_swaps" DROP CONSTRAINT "FK_7b1accb3c5506102d395f4712c4"`,
    );
    await queryRunner.query(`DROP TABLE "habit_swaps"`);
  }
}
