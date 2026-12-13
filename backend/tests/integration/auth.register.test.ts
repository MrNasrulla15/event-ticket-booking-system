import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a standard USER, hashes the password in SQLite, and omits password fields from the response', async () => {
    const app = createApp();
    const payload = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    };

    const response = await request(app)
      .post('/api/auth/register')
      .send(payload);

    expect(response.status).toBe(201);
    expect(response.body.user).toBeDefined();
    expect(response.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(response.body.user.id).toBeTruthy();
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const persistedUser = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });

    expect(persistedUser).not.toBeNull();
    expect(persistedUser?.name).toBe('Alice Johnson');
    expect(persistedUser?.role).toBe('USER');
    expect(persistedUser?.passwordHash).toBeDefined();
    expect(persistedUser?.passwordHash).not.toBe(payload.password);

    const isValidHash = await bcrypt.compare(
      payload.password,
      persistedUser!.passwordHash
    );
    expect(isValidHash).toBe(true);
  });

  it('rejects duplicate email registration with 409 Conflict and leaves only one user in SQLite', async () => {
    const app = createApp();
    const firstUser = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    };

    const firstResponse = await request(app)
      .post('/api/auth/register')
      .send(firstUser);
    expect(firstResponse.status).toBe(201);

    const duplicateResponse = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Another Alice',
        email: 'alice@example.com',
        password: 'AnotherPassword123!',
      });

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body.message).toMatch(/already/i);

    const userCount = await prisma.user.count({
      where: { email: 'alice@example.com' },
    });
    expect(userCount).toBe(1);
  });

  it.each([
    {
      label: 'empty name',
      payload: {
        name: '   ',
        email: 'alice@example.com',
        password: 'StrongPassword123!',
      },
    },
    {
      label: 'invalid email format',
      payload: {
        name: 'Alice Johnson',
        email: 'not-an-email',
        password: 'StrongPassword123!',
      },
    },
    {
      label: 'password shorter than 8 characters',
      payload: {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'short',
      },
    },
    {
      label: 'missing password',
      payload: {
        name: 'Alice Johnson',
        email: 'alice@example.com',
      },
    },
  ])(
    'rejects invalid input ($label) with 400 Bad Request and persists no user',
    async ({ payload }) => {
      const app = createApp();

      const response = await request(app)
        .post('/api/auth/register')
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body.message).toBeTruthy();

      const userCount = await prisma.user.count();
      expect(userCount).toBe(0);
    }
  );

  it('ignores client-supplied role and always assigns standard USER role', async () => {
    const app = createApp();

    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Privilege Test',
        email: 'privilege@example.com',
        password: 'StrongPassword123!',
        role: 'ADMIN',
      });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('USER');

    const persistedUser = await prisma.user.findUnique({
      where: { email: 'privilege@example.com' },
    });
    expect(persistedUser?.role).toBe('USER');
  });

  it('treats mixed-case and whitespace-padded duplicate emails as 409 Conflict', async () => {
    const app = createApp();

    const firstResponse = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'StrongPassword123!',
      });
    expect(firstResponse.status).toBe(201);

    const duplicateResponse = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Uppercase',
        email: '  ALICE@Example.COM  ',
        password: 'AnotherPassword123!',
      });

    expect(duplicateResponse.status).toBe(409);

    const userCount = await prisma.user.count();
    expect(userCount).toBe(1);
  });
});
