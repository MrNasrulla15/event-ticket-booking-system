import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';
import { cleanDatabase } from '../helpers/db.helper';

const prisma = new PrismaClient();

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows the booking owner to cancel before event start, restores seats once, and preserves history', async () => {
    const app = createApp();
    const userAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'owner@example.com'
    );

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-CANCEL-01',
        name: 'Rock Concert',
        venue: 'City Stadium',
        category: 'concert',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 90000,
        totalSeats: 20,
        availableSeats: 20,
      },
    });

    const bookRes = await userAgent
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const cancelRes = await userAgent.post(`/api/bookings/${bookingId}/cancel`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking).toMatchObject({
      id: bookingId,
      tickets: 3,
      unitPricePaise: 90000,
      totalPricePaise: 270000,
      status: 'CANCELLED',
    });

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(20);

    const historyRes = await userAgent.get('/api/bookings/me');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings).toHaveLength(1);
    expect(historyRes.body.bookings[0].status).toBe('CANCELLED');
  });

  it('forbids cancelling another user booking (even by ADMIN), and rejects 401/404 without altering seats', async () => {
    const app = createApp();
    const ownerAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'owner@example.com'
    );
    const otherUserAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'other@example.com'
    );
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-CANCEL-OWN',
        name: 'Theater Show',
        venue: 'Grand Stage',
        category: 'theatre',
        dateTime: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 70000,
        totalSeats: 20,
        availableSeats: 20,
      },
    });

    const bookRes = await ownerAgent
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id as string;

    const unauthRes = await request(app).post(
      `/api/bookings/${bookingId}/cancel`
    );
    expect(unauthRes.status).toBe(401);

    const otherUserRes = await otherUserAgent.post(
      `/api/bookings/${bookingId}/cancel`
    );
    expect(otherUserRes.status).toBe(403);

    const adminRes = await adminAgent.post(`/api/bookings/${bookingId}/cancel`);
    expect(adminRes.status).toBe(403);

    const notFoundRes = await ownerAgent.post(
      '/api/bookings/nonexistent-id/cancel'
    );
    expect(notFoundRes.status).toBe(404);

    const unchangedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchangedEvent.availableSeats).toBe(18);
  });

  it('rejects cancellation after event start and rejects double cancellation without restoring seats twice', async () => {
    const app = createApp();
    const ownerAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'owner@example.com'
    );
    const meRes = await ownerAgent.get('/api/auth/me');
    const ownerId = meRes.body.user.id as string;

    const upcomingEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-CANCEL-TWICE',
        name: 'Future Summit',
        venue: 'Hall 1',
        category: 'conference',
        dateTime: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 50000,
        totalSeats: 15,
        availableSeats: 15,
      },
    });

    const bookRes = await ownerAgent
      .post(`/api/events/${upcomingEvent.id}/book`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.booking.id as string;

    const firstCancelRes = await ownerAgent.post(
      `/api/bookings/${bookingId}/cancel`
    );
    expect(firstCancelRes.status).toBe(200);

    const secondCancelRes = await ownerAgent.post(
      `/api/bookings/${bookingId}/cancel`
    );
    expect(secondCancelRes.status).toBe(409);
    expect(secondCancelRes.body.message).toMatch(/already|cancel/i);

    const restoredEvent = await prisma.event.findUniqueOrThrow({
      where: { id: upcomingEvent.id },
    });
    expect(restoredEvent.availableSeats).toBe(15);

    const startedEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-CANCEL-STARTED',
        name: 'Started Match',
        venue: 'Stadium',
        category: 'sports',
        dateTime: new Date(Date.now() - 60 * 60 * 1000),
        ticketPricePaise: 60000,
        totalSeats: 30,
        availableSeats: 27,
      },
    });

    const startedBooking = await prisma.booking.create({
      data: {
        userId: ownerId,
        eventId: startedEvent.id,
        tickets: 3,
        unitPricePaise: 60000,
        totalPricePaise: 180000,
        status: 'CONFIRMED',
      },
    });

    const pastCancelRes = await ownerAgent.post(
      `/api/bookings/${startedBooking.id}/cancel`
    );
    expect(pastCancelRes.status).toBe(409);
    expect(pastCancelRes.body.message).toMatch(/started|past/i);

    const unchangedStartedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: startedEvent.id },
    });
    expect(unchangedStartedEvent.availableSeats).toBe(27);
  });

  it('restores seats exactly once under 5 concurrent cancellation requests on real SQLite', async () => {
    const app = createApp();
    const ownerAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'concurrent-cancel@example.com'
    );

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-CANCEL-RACE',
        name: 'Concurrent Cancel Event',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 100000,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const bookRes = await ownerAgent
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        ownerAgent.post(`/api/bookings/${bookingId}/cancel`)
      )
    );

    const statuses = responses.map((res) => res.status);
    expect(statuses.filter((s) => s >= 500)).toHaveLength(0);
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(4);

    const finalEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(finalEvent.availableSeats).toBe(10);
  });
});
