import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';

const prisma = new PrismaClient();

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await prisma.user.deleteMany();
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
});
