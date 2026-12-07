import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type SessionStore,
  type SessionRecord,
  type EmailTokenStore,
  type EmailTokenRecord,
  type EmailTokenPurpose,
} from '@nestjs/authentication';
import { DataSource } from 'typeorm';

const sessionFields = `id, user_id AS "userId", created_at AS "createdAt", expires_at AS "expiresAt", last_active_at AS "lastActiveAt", mfa, metadata`;
const tokenFields = `id, purpose, user_id AS "userId", email, fingerprint, created_at AS "createdAt", expires_at AS "expiresAt"`;

function sessionRecord(row: SessionRecord): SessionRecord {
  return {
    ...row,
    mfa: row.mfa ?? undefined,
    metadata: row.metadata ?? undefined,
  };
}
function tokenRecord(row: EmailTokenRecord): EmailTokenRecord {
  return { ...row, fingerprint: row.fingerprint ?? undefined };
}

@Injectable()
export class AuthenticationStore implements SessionStore, EmailTokenStore {
  constructor(
    private readonly database: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this, emailTokens: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const rows: SessionRecord[] = await this.database.query(
      `SELECT ${sessionFields} FROM auth_sessions WHERE id = $1`,
      [id],
    );
    return rows[0] ? sessionRecord(rows[0]) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    await this.database.query(
      `INSERT INTO auth_sessions (id, user_id, created_at, expires_at, last_active_at, mfa, metadata) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        record.id,
        record.userId,
        record.createdAt,
        record.expiresAt,
        record.lastActiveAt,
        record.mfa ? JSON.stringify(record.mfa) : null,
        record.metadata ? JSON.stringify(record.metadata) : null,
      ],
    );
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.database.query(
      'UPDATE auth_sessions SET last_active_at = $2 WHERE id = $1 AND last_active_at < $2',
      [id, lastActiveAt],
    );
  }

  async deleteSession(id: string): Promise<boolean> {
    const result = await this.database
      .createQueryBuilder()
      .delete()
      .from('auth_sessions')
      .where('id = :id', { id })
      .returning('id')
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows: SessionRecord[] = await this.database.query(
      `SELECT ${sessionFields} FROM auth_sessions WHERE user_id = $1`,
      [userId],
    );
    return rows.map(sessionRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.database.query('DELETE FROM auth_sessions WHERE user_id = $1', [
      userId,
    ]);
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.database.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(1796200000000)');
      await manager.query(
        'DELETE FROM auth_email_tokens WHERE expires_at <= $1',
        [record.createdAt],
      );
      await manager.query(
        'INSERT INTO auth_email_tokens (id, purpose, user_id, email, fingerprint, created_at, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [
          record.id,
          record.purpose,
          record.userId,
          record.email,
          record.fingerprint ?? null,
          record.createdAt,
          record.expiresAt,
        ],
      );
      await manager.query(
        `DELETE FROM auth_email_tokens WHERE id IN (SELECT id FROM auth_email_tokens ORDER BY expires_at DESC, id DESC OFFSET 10000)`,
      );
    });
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const result = await this.database
      .createQueryBuilder()
      .delete()
      .from('auth_email_tokens')
      .where('id = :id AND purpose = :purpose', { id, purpose })
      .returning(tokenFields)
      .execute();
    const rows = result.raw as EmailTokenRecord[];
    return rows[0] ? tokenRecord(rows[0]) : undefined;
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.database.query(
      'DELETE FROM auth_email_tokens WHERE user_id = $1 AND purpose = $2',
      [userId, purpose],
    );
  }
}
