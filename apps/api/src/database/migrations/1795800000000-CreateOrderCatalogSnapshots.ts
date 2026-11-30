import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateOrderCatalogSnapshots1795800000000 implements MigrationInterface {
  name = 'CreateOrderCatalogSnapshots1795800000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "order_catalog_snapshots" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "products" jsonb NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "pk_order_catalog_snapshots" PRIMARY KEY ("id")
    )`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "order_catalog_snapshots"');
  }
}
