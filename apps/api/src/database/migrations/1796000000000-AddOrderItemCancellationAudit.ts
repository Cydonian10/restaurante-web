import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddOrderItemCancellationAudit1796000000000 implements MigrationInterface {
  name = 'AddOrderItemCancellationAudit1796000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "order_items"
      ADD COLUMN "cancellation_reason" text,
      ADD COLUMN "cancelled_at" timestamptz,
      ADD COLUMN "cancelled_by_user_id" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "order_items"
      ADD CONSTRAINT "fk_order_items_cancelled_by_user"
      FOREIGN KEY ("cancelled_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "order_items" DROP CONSTRAINT "fk_order_items_cancelled_by_user"`);
    await queryRunner.query(`
      ALTER TABLE "order_items"
      DROP COLUMN "cancelled_by_user_id",
      DROP COLUMN "cancelled_at",
      DROP COLUMN "cancellation_reason"
    `);
  }
}
