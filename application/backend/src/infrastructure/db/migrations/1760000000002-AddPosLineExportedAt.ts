import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPosLineExportedAt1760000000002 implements MigrationInterface {
  name = 'AddPosLineExportedAt1760000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "TB_T_POS_LINE"
      ADD COLUMN IF NOT EXISTS "EXPORTED_AT" TIMESTAMPTZ NOT NULL DEFAULT now()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "TB_T_POS_LINE"
      DROP COLUMN IF EXISTS "EXPORTED_AT"
    `);
  }
}
