import { MigrationInterface, QueryRunner } from 'typeorm';

export class HabitExcuses1798683049116 implements MigrationInterface {
  name = 'HabitExcuses1798683049116';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "habit_excuses" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "habit_id" uuid NOT NULL, "from_date" date NOT NULL, "to_date" date NOT NULL, "reason" character varying(140) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_habit_excuses_dates" CHECK ("from_date" <= "to_date"), CONSTRAINT "PK_a0e5ecfcca144e7041e312b10bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "ix_habit_excuses_habit_id_from_date" ON "habit_excuses"  ("habit_id", "from_date") `,
    );
    await queryRunner.query(
      `ALTER TABLE "habit_excuses" ADD CONSTRAINT "FK_a97012789e11e3d0f60dc350fd1" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "habit_excuses" DROP CONSTRAINT "FK_a97012789e11e3d0f60dc350fd1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."ix_habit_excuses_habit_id_from_date"`,
    );
    await queryRunner.query(`DROP TABLE "habit_excuses"`);
  }
}
