import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddTableSessionCustomers1795700000000 implements MigrationInterface {
  name = 'AddTableSessionCustomers1795700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "table_session_customers" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "table_session_id" uuid NOT NULL,
        "sequence" integer NOT NULL,
        "name" text,
        CONSTRAINT "pk_table_session_customers" PRIMARY KEY ("id"),
        CONSTRAINT "uq_table_session_customers_session_sequence" UNIQUE ("table_session_id", "sequence"),
        CONSTRAINT "uq_table_session_customers_id_session" UNIQUE ("id", "table_session_id"),
        CONSTRAINT "chk_table_session_customers_sequence_positive" CHECK ("sequence" > 0),
        CONSTRAINT "fk_table_session_customers_session" FOREIGN KEY ("table_session_id") REFERENCES "table_sessions"("id") ON DELETE RESTRICT
      )
    `);
    // La especificación confirma que no hay pedidos previos; no se descarta historial.
    await queryRunner.query(`ALTER TABLE "orders" ADD COLUMN "customer_id" uuid NOT NULL`);
    await queryRunner.query(`
      ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_customer_session"
      FOREIGN KEY ("customer_id", "table_session_id")
      REFERENCES "table_session_customers"("id", "table_session_id") ON DELETE RESTRICT
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "fk_orders_customer_session"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "customer_id"`);
    await queryRunner.query(`DROP TABLE "table_session_customers"`);
  }
}
