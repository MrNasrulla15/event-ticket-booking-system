import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();

describe('POST /api/events', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows ADMIN to create an event and persists it in SQLite with availableSeats equal to totalSeats', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const response = await adminAgent.post('/api/events').send({
      eventCode: 'EVT-CONCERT-01',
      name: 'Indie Rock Night',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      dateTime: futureDate,
      ticketPricePaise: 149900,
      totalSeats: 200,
    });

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({
      eventCode: 'EVT-CONCERT-01',
      name: 'Indie Rock Night',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      ticketPricePaise: 149900,
      totalSeats: 200,
      availableSeats: 200,
    });
    expect(response.body.event.id).toBeTruthy();

    const persisted = await prisma.event.findUnique({
      where: { eventCode: 'EVT-CONCERT-01' },
    });
    expect(persisted).not.toBeNull();
    expect(persisted?.ticketPricePaise).toBe(149900);
    expect(persisted?.totalSeats).toBe(200);
    expect(persisted?.availableSeats).toBe(200);
  });

  it('forbids standard USER from creating an event with 403 Forbidden', async () => {
    const app = createApp();
    const userAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'user@example.com'
    );
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const response = await userAgent.post('/api/events').send({
      eventCode: 'EVT-CONCERT-02',
      name: 'Unauthorized Event',
      venue: 'Test Venue',
      category: 'concert',
      dateTime: futureDate,
      ticketPricePaise: 50000,
      totalSeats: 50,
    });

    expect(response.status).toBe(403);
    expect(response.body.message).toBeTruthy();
    expect(await prisma.event.count()).toBe(0);
  });

  it('rejects unauthenticated requests to POST /api/events with 401 Unauthorized', async () => {
    const app = createApp();
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const response = await request(app).post('/api/events').send({
      eventCode: 'EVT-CONCERT-03',
      name: 'Unauthenticated Event',
      venue: 'Test Venue',
      category: 'concert',
      dateTime: futureDate,
      ticketPricePaise: 50000,
      totalSeats: 50,
    });

    expect(response.status).toBe(401);
    expect(await prisma.event.count()).toBe(0);
  });

  it('rejects duplicate eventCode (including case variations) with 409 Conflict', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const firstRes = await adminAgent.post('/api/events').send({
      eventCode: 'EVT-DUP-01',
      name: 'First Event',
      venue: 'Venue A',
      category: 'conference',
      dateTime: futureDate,
      ticketPricePaise: 50000,
      totalSeats: 100,
    });
    expect(firstRes.status).toBe(201);

    const exactDupRes = await adminAgent.post('/api/events').send({
      eventCode: 'EVT-DUP-01',
      name: 'Second Event',
      venue: 'Venue B',
      category: 'conference',
      dateTime: futureDate,
      ticketPricePaise: 70000,
      totalSeats: 50,
    });
    expect(exactDupRes.status).toBe(409);
    expect(exactDupRes.body.message).toMatch(/event code|already/i);

    const caseDupRes = await adminAgent.post('/api/events').send({
      eventCode: '  evt-dup-01  ',
      name: 'Third Event',
      venue: 'Venue C',
      category: 'conference',
      dateTime: futureDate,
      ticketPricePaise: 70000,
      totalSeats: 50,
    });
    expect(caseDupRes.status).toBe(409);
    expect(await prisma.event.count()).toBe(1);
  });

  it.each([
    {
      label: 'negative ticketPricePaise',
      overrides: { ticketPricePaise: -100 },
    },
    {
      label: 'fractional ticketPricePaise',
      overrides: { ticketPricePaise: 99.5 },
    },
    {
      label: 'zero totalSeats',
      overrides: { totalSeats: 0 },
    },
    {
      label: 'invalid category',
      overrides: { category: 'comedy' },
    },
    {
      label: 'invalid dateTime',
      overrides: { dateTime: 'not-a-date' },
    },
  ])(
    'rejects invalid event payload ($label) with 400 Bad Request',
    async ({ overrides }) => {
      const app = createApp();
      const adminAgent = await createAuthenticatedAgent(
        app,
        prisma,
        'ADMIN',
        'admin@example.com'
      );
      const futureDate = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      ).toISOString();

      const response = await adminAgent.post('/api/events').send({
        eventCode: 'EVT-BAD-01',
        name: 'Validation Check',
        venue: 'Test Venue',
        category: 'sports',
        dateTime: futureDate,
        ticketPricePaise: 10000,
        totalSeats: 20,
        ...overrides,
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toBeTruthy();
      expect(await prisma.event.count()).toBe(0);
    }
  );

  it('rejects non-HTTP(S) imageUrl schemes such as javascript: and data: with 400 Bad Request', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );
    const futureDate = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    const basePayload = {
      eventCode: 'EVT-URL-01',
      name: 'URL Scheme Check',
      venue: 'Test Venue',
      category: 'concert',
      dateTime: futureDate,
      ticketPricePaise: 10000,
      totalSeats: 20,
    };

    const jsRes = await adminAgent.post('/api/events').send({
      ...basePayload,
      imageUrl: 'javascript:alert(1)',
    });
    expect(jsRes.status).toBe(400);
    expect(jsRes.body.message).toMatch(/image url|http/i);

    const dataRes = await adminAgent.post('/api/events').send({
      ...basePayload,
      eventCode: 'EVT-URL-02',
      imageUrl: 'data:text/html,<script>alert(1)</script>',
    });
    expect(dataRes.status).toBe(400);
    expect(dataRes.body.message).toMatch(/image url|http/i);
    expect(await prisma.event.count()).toBe(0);

    const httpsRes = await adminAgent.post('/api/events').send({
      ...basePayload,
      eventCode: 'EVT-URL-03',
      imageUrl: 'https://example.com/poster.jpg',
    });
    expect(httpsRes.status).toBe(201);
  });
});
