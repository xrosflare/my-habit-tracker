import { MigrationInterface, QueryRunner } from 'typeorm';

export class HabitArchive1798767566628 implements MigrationInterface {
  name = 'HabitArchive1798767566628';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "habits" ADD "archived_at" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "habits" DROP COLUMN "archived_at"`);
  }
}
