import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();
const TRUSTED_ORIGIN = process.env.FRONTEND_URL ?? 'http://localhost:5173';

describe('CORS and Origin/Referer CSRF protection', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows credentialed CORS only for FRONTEND_URL and omits Access-Control-Allow-Origin for untrusted origins', async () => {
    const app = createApp();

    const trustedRes = await request(app)
      .options('/api/auth/login')
      .set('Origin', TRUSTED_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');

    expect(trustedRes.headers['access-control-allow-origin']).toBe(
      TRUSTED_ORIGIN
    );
    expect(trustedRes.headers['access-control-allow-credentials']).toBe('true');

    const untrustedRes = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');

    expect(untrustedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects state-changing requests with untrusted Origin or Referer with 403 Forbidden', async () => {
    const app = createApp();

    const badOriginRes = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example');

    expect(badOriginRes.status).toBe(403);
    expect(badOriginRes.body.message).toMatch(/origin/i);

    const badRefererRes = await request(app)
      .post('/api/auth/logout')
      .set('Referer', 'https://evil.example/csrf-attack.html');

    expect(badRefererRes.status).toBe(403);
    expect(badRefererRes.body.message).toMatch(/origin/i);
  });

  it('allows state-changing requests from the trusted FRONTEND_URL origin', async () => {
    const app = createApp();

    const trustedLogoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Origin', TRUSTED_ORIGIN);

    expect(trustedLogoutRes.status).toBe(200);
  });

  it('sets defensive security headers and disables X-Powered-By', async () => {
    const app = createApp();

    const response = await request(app).get('/api/auth/me');

    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
  });
});
