import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDailySalesCompositeIndex1760000000001
  implements MigrationInterface
{
  name = 'AddDailySalesCompositeIndex1760000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_DAILY_SALES_BDATE_STORE"
      ON "TB_R_DAILY_SALES" ("BUSINESS_DATE" DESC, "STORE_ID" ASC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_DAILY_SALES_BDATE_STORE"
    `);
  }
}
