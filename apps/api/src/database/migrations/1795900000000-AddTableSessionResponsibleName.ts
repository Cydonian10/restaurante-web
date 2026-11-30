import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class AddTableSessionResponsibleName1795900000000 implements MigrationInterface {
  name = 'AddTableSessionResponsibleName1795900000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "table_sessions" ADD COLUMN IF NOT EXISTS "responsible_name" text',
    );
  }

  async down(_queryRunner: QueryRunner): Promise<void> {
    // Conservar la columna y sus datos: pudo existir antes de esta migración.
  }
}
