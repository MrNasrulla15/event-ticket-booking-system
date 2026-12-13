import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();

describe('GET /api/auth/me', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 200 and the authenticated user when a valid access_token cookie is sent', async () => {
    const app = createApp();
    const agent = request.agent(app);

    const registerRes = await agent.post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });
    expect(registerRes.status).toBe(201);

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });
    expect(loginRes.status).toBe(200);

    const meRes = await agent.get('/api/auth/me');

    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toMatchObject({
      id: registerRes.body.user.id,
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(meRes.body.user.password).toBeUndefined();
    expect(meRes.body.user.passwordHash).toBeUndefined();
  });

  it('returns 401 Unauthorized when no access_token cookie is provided', async () => {
    const app = createApp();

    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.message).toBeTruthy();
  });

  it('returns 401 Unauthorized when the JWT cookie is malformed or expired', async () => {
    const app = createApp();

    const malformedRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', ['access_token=not.a.valid.jwt']);
    expect(malformedRes.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: 'some-user-id', role: 'USER' },
      process.env.JWT_SECRET!,
      { expiresIn: '-10s' }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`access_token=${expiredToken}`]);

    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.message).toBeTruthy();
  });
});

describe('POST /api/auth/logout', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  it('clears the access_token cookie with matching options and invalidates subsequent /api/auth/me requests', async () => {
    const app = createApp();
    const agent = request.agent(app);

    await agent.post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });
    expect(loginRes.status).toBe(200);

    const logoutRes = await agent.post('/api/auth/logout');

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.message).toBeTruthy();

    const rawSetCookie = logoutRes.headers['set-cookie'];
    const cookies = Array.isArray(rawSetCookie)
      ? rawSetCookie
      : rawSetCookie
        ? [rawSetCookie]
        : [];
    const clearedCookie = cookies.find((cookie) =>
      cookie.startsWith('access_token=;')
    );

    expect(clearedCookie).toBeDefined();
    expect(clearedCookie).toMatch(/HttpOnly/i);
    expect(clearedCookie).toMatch(/SameSite=Lax/i);
    expect(clearedCookie).toMatch(/Path=\//i);
    expect(clearedCookie).toMatch(/(Expires=Thu, 01 Jan 1970|Max-Age=0)/i);

    const meAfterLogoutRes = await agent.get('/api/auth/me');
    expect(meAfterLogoutRes.status).toBe(401);
  });
});
