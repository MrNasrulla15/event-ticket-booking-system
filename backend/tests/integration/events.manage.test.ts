import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();

describe('PUT /api/events/:id and POST /api/events/:id/add-seats', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows ADMIN to update an event and recalculates availableSeats while preserving reserved seats', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const created = await prisma.event.create({
      data: {
        eventCode: 'EVT-UPD-01',
        name: 'Original Name',
        venue: 'Original Venue',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 100000,
        totalSeats: 100,
        availableSeats: 70, // 30 confirmed reservations
      },
    });

    const response = await adminAgent.put(`/api/events/${created.id}`).send({
      eventCode: 'evt-upd-01',
      name: 'Updated Concert Name',
      venue: 'Updated Arena',
      category: 'concert',
      dateTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      ticketPricePaise: 125000,
      totalSeats: 120,
    });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      id: created.id,
      eventCode: 'EVT-UPD-01',
      name: 'Updated Concert Name',
      venue: 'Updated Arena',
      ticketPricePaise: 125000,
      totalSeats: 120,
      availableSeats: 90, // 120 - 30 reserved
    });
  });

  it('rejects reducing totalSeats below confirmed reserved seats with 409 Conflict', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const created = await prisma.event.create({
      data: {
        eventCode: 'EVT-SEAT-LIMIT',
        name: 'Reserved Event',
        venue: 'Hall A',
        category: 'conference',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 50000,
        totalSeats: 100,
        availableSeats: 70, // 30 reserved
      },
    });

    const response = await adminAgent.put(`/api/events/${created.id}`).send({
      eventCode: 'EVT-SEAT-LIMIT',
      name: 'Reserved Event',
      venue: 'Hall A',
      category: 'conference',
      dateTime: created.dateTime.toISOString(),
      ticketPricePaise: 50000,
      totalSeats: 25,
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/reserved|seat/i);

    const unchanged = await prisma.event.findUnique({ where: { id: created.id } });
    expect(unchanged?.totalSeats).toBe(100);
    expect(unchanged?.availableSeats).toBe(70);
  });

  it('rejects updating an event with another event code (409) and enforces ADMIN/404 checks', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );
    const userAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'user@example.com'
    );

    const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const first = await prisma.event.create({
      data: {
        eventCode: 'EVT-ONE',
        name: 'Event One',
        venue: 'Venue 1',
        category: 'sports',
        dateTime: future,
        ticketPricePaise: 50000,
        totalSeats: 50,
        availableSeats: 50,
      },
    });
    const second = await prisma.event.create({
      data: {
        eventCode: 'EVT-TWO',
        name: 'Event Two',
        venue: 'Venue 2',
        category: 'sports',
        dateTime: future,
        ticketPricePaise: 60000,
        totalSeats: 60,
        availableSeats: 60,
      },
    });

    const dupCodeRes = await adminAgent.put(`/api/events/${second.id}`).send({
      eventCode: 'EVT-ONE',
      name: 'Event Two',
      venue: 'Venue 2',
      category: 'sports',
      dateTime: future.toISOString(),
      ticketPricePaise: 60000,
      totalSeats: 60,
    });
    expect(dupCodeRes.status).toBe(409);

    const forbiddenRes = await userAgent.put(`/api/events/${first.id}`).send({
      eventCode: 'EVT-ONE',
      name: 'User Edit',
      venue: 'Venue 1',
      category: 'sports',
      dateTime: future.toISOString(),
      ticketPricePaise: 50000,
      totalSeats: 50,
    });
    expect(forbiddenRes.status).toBe(403);

    const notFoundRes = await adminAgent.put('/api/events/nonexistent-id').send({
      eventCode: 'EVT-MISSING',
      name: 'Missing',
      venue: 'Venue',
      category: 'sports',
      dateTime: future.toISOString(),
      ticketPricePaise: 50000,
      totalSeats: 50,
    });
    expect(notFoundRes.status).toBe(404);
  });

  it('allows ADMIN to add seats to an upcoming event and blocks USER or invalid seat counts', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );
    const userAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'user@example.com'
    );

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-ADD-SEATS',
        name: 'Theater Play',
        venue: 'Prithvi Theatre',
        category: 'theatre',
        dateTime: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 80000,
        totalSeats: 100,
        availableSeats: 60,
      },
    });

    const forbiddenRes = await userAgent
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 50 });
    expect(forbiddenRes.status).toBe(403);

    const badCountRes = await adminAgent
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 0 });
    expect(badCountRes.status).toBe(400);

    const addRes = await adminAgent
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 50 });

    expect(addRes.status).toBe(200);
    expect(addRes.body.event).toMatchObject({
      id: event.id,
      totalSeats: 150,
      availableSeats: 110,
    });

    const notFoundRes = await adminAgent
      .post('/api/events/nonexistent-id/add-seats')
      .send({ seats: 10 });
    expect(notFoundRes.status).toBe(404);
  });

  it('rejects adding seats to an event that has already started with 409 Conflict', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-STARTED',
        name: 'Started Concert',
        venue: 'Old Dome',
        category: 'concert',
        dateTime: new Date(Date.now() - 60 * 60 * 1000),
        ticketPricePaise: 90000,
        totalSeats: 80,
        availableSeats: 10,
      },
    });

    const response = await adminAgent
      .post(`/api/events/${pastEvent.id}/add-seats`)
      .send({ seats: 20 });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/started|past/i);

    const unchanged = await prisma.event.findUnique({
      where: { id: pastEvent.id },
    });
    expect(unchanged?.totalSeats).toBe(80);
    expect(unchanged?.availableSeats).toBe(10);
  });

  it('allows ADMIN to clear optional description and imageUrl to null on PUT /api/events/:id', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const created = await prisma.event.create({
      data: {
        eventCode: 'EVT-CLR-01',
        name: 'Clearable Optional Fields',
        venue: 'Main Arena',
        category: 'concert',
        description: 'Temporary promo text',
        imageUrl: 'https://example.com/old-poster.jpg',
        dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 100000,
        totalSeats: 50,
        availableSeats: 50,
      },
    });

    const response = await adminAgent.put(`/api/events/${created.id}`).send({
      eventCode: 'EVT-CLR-01',
      name: 'Clearable Optional Fields',
      venue: 'Main Arena',
      category: 'concert',
      dateTime: created.dateTime.toISOString(),
      ticketPricePaise: 100000,
      totalSeats: 50,
      description: null,
      imageUrl: null,
    });

    expect(response.status).toBe(200);
    expect(response.body.event.description).toBeNull();
    expect(response.body.event.imageUrl).toBeNull();

    const persisted = await prisma.event.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(persisted.description).toBeNull();
    expect(persisted.imageUrl).toBeNull();
  });
});
