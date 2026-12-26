import { MigrationInterface, QueryRunner } from 'typeorm';

export class HabitIcon1798303434802 implements MigrationInterface {
  name = 'HabitIcon1798303434802';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "habits" ADD "icon" character varying(16)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "habits" DROP COLUMN "icon"`);
  }
}
