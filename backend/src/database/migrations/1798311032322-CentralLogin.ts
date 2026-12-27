import { MigrationInterface, QueryRunner } from 'typeorm';

export class CentralLogin1798311032322 implements MigrationInterface {
  name = 'CentralLogin1798311032322';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // As pessoas passam a vir da Central, com o id de lá. Os três usuários
    // fictícios da entrada sem senha saem com os hábitos deles, porque ninguém
    // mais consegue entrar como eles, e as sessões abertas assim deixam de valer.
    await queryRunner.query(`DELETE FROM "sessions"`);
    await queryRunner.query(
      `DELETE FROM "users" WHERE "username" IN ('ana', 'bruno', 'carla')`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_users_username"`);
    await queryRunner.query(
      `CREATE TABLE "oidc_states" ("state" text NOT NULL, "transaction" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_197986396522286789f68da86a5" PRIMARY KEY ("state"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_oidc_states_expires_at" ON "oidc_states"  ("expires_at") `,
    );
    await queryRunner.query(`ALTER TABLE "sessions" ADD "central_sid" text`);
    await queryRunner.query(`ALTER TABLE "sessions" ADD "id_token" text`);
    await queryRunner.query(`ALTER TABLE "sessions" ADD "refresh_token" text`);
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD "checked_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "username" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sessions_central_sid" ON "sessions"  ("central_sid") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_sessions_central_sid"`);
    await queryRunner.query(
      `UPDATE "users" SET "username" = "id"::text WHERE "username" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "checked_at"`);
    await queryRunner.query(
      `ALTER TABLE "sessions" DROP COLUMN "refresh_token"`,
    );
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "id_token"`);
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "central_sid"`);
    await queryRunner.query(`DROP INDEX "public"."idx_oidc_states_expires_at"`);
    await queryRunner.query(`DROP TABLE "oidc_states"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_username" ON "users" USING btree ("username") `,
    );
  }
}
