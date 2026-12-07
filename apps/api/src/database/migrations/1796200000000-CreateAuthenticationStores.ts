import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateAuthenticationStores1796200000000 implements MigrationInterface {
  name = 'CreateAuthenticationStores1796200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE auth_sessions (
      id varchar(64) PRIMARY KEY, user_id text NOT NULL,
      created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
      last_active_at timestamptz NOT NULL, mfa jsonb, metadata jsonb
    )`);
    await queryRunner.query(
      'CREATE INDEX idx_auth_sessions_user ON auth_sessions (user_id)',
    );
    await queryRunner.query(`CREATE TABLE auth_email_tokens (
      id varchar(64) PRIMARY KEY, purpose text NOT NULL, user_id text NOT NULL,
      email text NOT NULL, fingerprint text, created_at timestamptz NOT NULL,
      expires_at timestamptz NOT NULL
    )`);
    await queryRunner.query(
      'CREATE INDEX idx_auth_email_tokens_user_purpose ON auth_email_tokens (user_id, purpose)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_auth_email_tokens_expiry ON auth_email_tokens (expires_at)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE auth_email_tokens');
    await queryRunner.query('DROP TABLE auth_sessions');
  }
}
