import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('authenticates a registered user, sets a signed JWT in an HttpOnly cookie, and returns safe user fields', async () => {
    const app = createApp();
    const credentials = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    };

    const registerResponse = await request(app)
      .post('/api/auth/register')
      .send(credentials);
    expect(registerResponse.status).toBe(201);

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: credentials.email,
        password: credentials.password,
      });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.user).toMatchObject({
      id: registerResponse.body.user.id,
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(loginResponse.body.user.password).toBeUndefined();
    expect(loginResponse.body.user.passwordHash).toBeUndefined();

    const rawSetCookie = loginResponse.headers['set-cookie'];
    const cookies = Array.isArray(rawSetCookie)
      ? rawSetCookie
      : rawSetCookie
        ? [rawSetCookie]
        : [];
    const authCookie = cookies.find((cookie) =>
      cookie.startsWith('access_token=')
    );

    expect(authCookie).toBeDefined();
    expect(authCookie).toMatch(/HttpOnly/i);
    expect(authCookie).toMatch(/SameSite=Lax/i);
    expect(authCookie).toMatch(/Path=\//i);

    const token = authCookie!.split(';')[0].replace('access_token=', '');
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      sub: string;
      role: string;
    };

    expect(decoded.sub).toBe(registerResponse.body.user.id);
    expect(decoded.role).toBe('USER');
  });

  it('rejects wrong password with 401 Unauthorized and sets no access_token cookie', async () => {
    const app = createApp();

    await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    const loginResponse = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword999!',
    });

    expect(loginResponse.status).toBe(401);
    expect(loginResponse.body.message).toBe('Invalid email or password');
    expect(loginResponse.headers['set-cookie']).toBeUndefined();
  });

  it('rejects unknown email with 401 Unauthorized and sets no access_token cookie', async () => {
    const app = createApp();

    const loginResponse = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'StrongPassword123!',
    });

    expect(loginResponse.status).toBe(401);
    expect(loginResponse.body.message).toBe('Invalid email or password');
    expect(loginResponse.headers['set-cookie']).toBeUndefined();
  });
});
