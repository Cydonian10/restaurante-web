import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateCustomerPayments1796100000000 implements MigrationInterface {
  name = 'CreateCustomerPayments1796100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "payment_method_enum" AS ENUM ('CASH', 'YAPE')
    `);
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "table_session_customer_id" uuid NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "method" "payment_method_enum" NOT NULL,
        "paid_at" timestamptz NOT NULL,
        CONSTRAINT "pk_payments" PRIMARY KEY ("id"),
        CONSTRAINT "uq_payments_table_session_customer" UNIQUE ("table_session_customer_id"),
        CONSTRAINT "chk_payments_amount_positive" CHECK ("amount" > 0),
        CONSTRAINT "fk_payments_table_session_customer"
          FOREIGN KEY ("table_session_customer_id")
          REFERENCES "table_session_customers"("id") ON DELETE RESTRICT
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(`DROP TYPE "payment_method_enum"`);
  }
}
