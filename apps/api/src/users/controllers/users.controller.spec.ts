import { AuthenticationModule, TokenService } from '@nestjs/authentication';
import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { User } from '../../auth/entities/user.entity.js';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { UserRole } from '../enums/user-role.enum.js';
import { UsersController } from './users.controller.js';

describe('POST /users authorization and validation', () => {
  let app: INestApplication;
  let tokens: TokenService;
  const commands = { execute: vi.fn() };
  const queries = { execute: vi.fn() };
  const users = {
    findOneBy: vi.fn(async ({ id }: { id: string }) =>
      Object.values(UserRole).includes(id as UserRole)
        ? { id, role: id, isActive: true, sessionVersion: 0 }
        : null,
    ),
  };
  const data = {
    name: 'Ana',
    email: 'ana@example.com',
    password: 'password123',
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        AuthenticationModule.forRoot({
          accessToken: {
            key: 'test-secret-with-at-least-32-characters',
            ttl: '1h',
          },
          refreshToken: false,
        }),
      ],
      controllers: [UsersController],
      providers: [
        JwtAuthProvider,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: CommandBus, useValue: commands },
        { provide: QueryBus, useValue: queries },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    tokens = app.get(TokenService);
  });

  beforeEach(() => {
    queries.execute.mockReset();
    commands.execute.mockReset();
    commands.execute.mockResolvedValue({
      id: 'created-user',
      ...data,
      role: UserRole.ADMIN,
      emailVerified: false,
      person: { name: data.name, lastName: null },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects missing and invalid credentials before dispatching creation', async () => {
    await request(app.getHttpServer()).post('/users').send(data).expect(401);
    await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', 'Bearer invalid')
      .send(data)
      .expect(401);
    expect(commands.execute).not.toHaveBeenCalled();
  });

  it.each(Object.values(UserRole).filter((role) => role !== UserRole.ADMIN))(
    'rejects authenticated role %s',
    async (role) => {
      const { accessToken } = await tokens.issue(role);
      await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ ...data, role: UserRole.ADMIN })
        .expect(403);
      expect(commands.execute).not.toHaveBeenCalled();
    },
  );

  it('allows an administrator to select a role and omits password data in the response', async () => {
    const { accessToken } = await tokens.issue(UserRole.ADMIN);
    const response = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ ...data, role: UserRole.ADMIN })
      .expect(201);
    expect(commands.execute.mock.calls[0][0].data).toEqual({
      ...data,
      role: UserRole.ADMIN,
    });
    expect(response.body.role).toBe(UserRole.ADMIN);
    expect(response.body).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('rejects an invalid role before dispatching creation', async () => {
    const { accessToken } = await tokens.issue(UserRole.ADMIN);
    await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ ...data, role: 'INVALID' })
      .expect(400);
    expect(commands.execute).not.toHaveBeenCalled();
  });

  describe('PATCH /users/:id/password', () => {
    const path = '/users/a27aa1c9-16ef-46b8-9255-7961a69e4015/password';
    it('requires an administrator', async () => {
      await request(app.getHttpServer())
        .patch(path)
        .send({ password: 'new-password' })
        .expect(401);
      const { accessToken } = await tokens.issue(UserRole.CLIENTE);
      await request(app.getHttpServer())
        .patch(path)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ password: 'new-password' })
        .expect(403);
      expect(commands.execute).not.toHaveBeenCalled();
    });
    it('validates password length and changes it without returning credentials', async () => {
      const { accessToken } = await tokens.issue(UserRole.ADMIN);
      for (const password of ['short', 'x'.repeat(129)]) {
        await request(app.getHttpServer())
          .patch(path)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ password })
          .expect(400);
      }
      expect(commands.execute).not.toHaveBeenCalled();
      const response = await request(app.getHttpServer())
        .patch(path)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ password: 'new-password' })
        .expect(204);
      expect(response.text).toBe('');
      expect(commands.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'a27aa1c9-16ef-46b8-9255-7961a69e4015',
          password: 'new-password',
        }),
      );
    });
  });
  describe('PUT /users/:id', () => {
    const id = 'a27aa1c9-16ef-46b8-9255-7961a69e4015';
    const edit = { name: 'Ana', email: 'ana@example.com', role: UserRole.MOZO };

    it('requires authentication and ADMIN before dispatching an update', async () => {
      await request(app.getHttpServer())
        .put(`/users/${id}`)
        .send(edit)
        .expect(401);
      for (const role of Object.values(UserRole).filter(
        (r) => r !== UserRole.ADMIN,
      )) {
        const { accessToken } = await tokens.issue(role);
        await request(app.getHttpServer())
          .put(`/users/${id}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send(edit)
          .expect(403);
      }
      expect(commands.execute).not.toHaveBeenCalled();
    });

    it('validates the id and payload before dispatching an update', async () => {
      const { accessToken } = await tokens.issue(UserRole.ADMIN);
      await request(app.getHttpServer())
        .put('/users/invalid')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(edit)
        .expect(400);
      await request(app.getHttpServer())
        .put(`/users/${id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ ...edit, email: 'invalid' })
        .expect(400);
      expect(commands.execute).not.toHaveBeenCalled();
    });

    it('dispatches an administrative update and returns the detail', async () => {
      const detail = {
        id,
        ...edit,
        emailVerified: false,
        isActive: true,
        person: { name: edit.name, phone: null },
      };
      commands.execute.mockResolvedValue(detail);
      const { accessToken } = await tokens.issue(UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .put(`/users/${id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ ...edit, phone: null })
        .expect(200);
      expect(commands.execute.mock.calls[0][0]).toMatchObject({
        id,
        data: { ...edit, phone: null },
      });
      expect(response.body).toEqual(detail);
    });
  });

  describe('PATCH /users/:id/activity', () => {
    const id = 'a27aa1c9-16ef-46b8-9255-7961a69e4015';

    it('requires ADMIN before dispatching an activity change', async () => {
      await request(app.getHttpServer())
        .patch(`/users/${id}/activity`)
        .send({ isActive: false })
        .expect(401);
      for (const role of Object.values(UserRole).filter(
        (r) => r !== UserRole.ADMIN,
      )) {
        const { accessToken } = await tokens.issue(role);
        await request(app.getHttpServer())
          .patch(`/users/${id}/activity`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ isActive: false })
          .expect(403);
      }
      expect(commands.execute).not.toHaveBeenCalled();
    });

    it('rejects invalid identifiers and activity values before dispatching', async () => {
      const { accessToken } = await tokens.issue(UserRole.ADMIN);
      await request(app.getHttpServer())
        .patch('/users/invalid/activity')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ isActive: false })
        .expect(400);
      for (const body of [{}, { isActive: 'false' }, { isActive: null }]) {
        await request(app.getHttpServer())
          .patch(`/users/${id}/activity`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send(body)
          .expect(400);
      }
      expect(commands.execute).not.toHaveBeenCalled();
    });

    it.each([true, false])(
      'dispatches activity %s with the authenticated actor',
      async (isActive) => {
        commands.execute.mockResolvedValue({ id, isActive });
        const { accessToken } = await tokens.issue(UserRole.ADMIN);
        const response = await request(app.getHttpServer())
          .patch(`/users/${id}/activity`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ isActive })
          .expect(200);
        expect(response.body).toEqual({ id, isActive });
        expect(commands.execute).toHaveBeenCalledWith(
          expect.objectContaining({ id, actorId: UserRole.ADMIN, isActive }),
        );
      },
    );
  });

  describe('GET /users/:id', () => {
    const id = 'a27aa1c9-16ef-46b8-9255-7961a69e4015';

    it('requires authentication and ADMIN before querying a detail', async () => {
      await request(app.getHttpServer()).get(`/users/${id}`).expect(401);
      const { accessToken } = await tokens.issue(UserRole.CLIENTE);
      await request(app.getHttpServer())
        .get(`/users/${id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(403);
      expect(queries.execute).not.toHaveBeenCalled();
    });

    it('validates the id before querying the detail', async () => {
      const { accessToken } = await tokens.issue(UserRole.ADMIN);
      await request(app.getHttpServer())
        .get('/users/not-a-uuid')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
      expect(queries.execute).not.toHaveBeenCalled();
    });

    it('allows an administrator to read the detail', async () => {
      const detail = {
        id,
        email: 'ana@example.com',
        role: UserRole.CLIENTE,
        emailVerified: false,
        isActive: false,
        person: null,
      };
      queries.execute.mockResolvedValue(detail);
      const { accessToken } = await tokens.issue(UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .get(`/users/${id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect(response.body).toEqual(detail);
      expect(queries.execute.mock.calls[0][0]).toMatchObject({ id });
    });
  });
});
