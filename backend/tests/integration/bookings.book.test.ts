import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';

const prisma = new PrismaClient();

describe('POST /api/events/:id/book', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('books tickets atomically, computes integer paise total server-side, decrements seats, and stores CONFIRMED booking', async () => {
    const app = createApp();
    const userAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'booker@example.com'
    );
    const meRes = await userAgent.get('/api/auth/me');
    const userId = meRes.body.user.id as string;

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-BOOK-01',
        name: 'Jazz Evening',
        venue: 'Blue Note Hall',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 125050,
        totalSeats: 50,
        availableSeats: 50,
      },
    });

    // Attempt to spoof price/userId/status must be ignored by the server.
    const response = await userAgent
      .post(`/api/events/${event.id}/book`)
      .send({
        tickets: 3,
        unitPricePaise: 1,
        totalPricePaise: 1,
        userId: 'spoofed-user-id',
        status: 'CANCELLED',
      });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      userId,
      eventId: event.id,
      tickets: 3,
      unitPricePaise: 125050,
      totalPricePaise: 375150,
      status: 'CONFIRMED',
    });
    expect(response.body.booking.id).toBeTruthy();
    expect(response.body.booking.bookingTime).toBeTruthy();

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(47);
    expect(updatedEvent.totalSeats).toBe(50);

    const persistedBooking = await prisma.booking.findUnique({
      where: { id: response.body.booking.id },
    });
    expect(persistedBooking).not.toBeNull();
    expect(persistedBooking?.totalPricePaise).toBe(375150);
  });

  it.each([
    { label: 'zero tickets', payload: { tickets: 0 } },
    { label: 'negative tickets', payload: { tickets: -2 } },
    { label: 'fractional tickets', payload: { tickets: 1.5 } },
    { label: 'missing tickets', payload: {} },
  ])(
    'rejects invalid ticket count ($label) with 400 Bad Request and leaves seats unchanged',
    async ({ payload }) => {
      const app = createApp();
      const userAgent = await createAuthenticatedAgent(
        app,
        prisma,
        'USER',
        'booker@example.com'
      );

      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-VAL',
          name: 'Validation Show',
          venue: 'Studio 1',
          category: 'theatre',
          dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
          ticketPricePaise: 50000,
          totalSeats: 20,
          availableSeats: 20,
        },
      });

      const response = await userAgent
        .post(`/api/events/${event.id}/book`)
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body.message).toBeTruthy();

      const unchanged = await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
      });
      expect(unchanged.availableSeats).toBe(20);
      expect(await prisma.booking.count()).toBe(0);
    }
  );

  it('rejects insufficient seats (409), nonexistent event (404), started event (409), and unauthenticated requests (401)', async () => {
    const app = createApp();
    const userAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'booker@example.com'
    );

    const limitedEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-BOOK-LOW',
        name: 'Small Gig',
        venue: 'Club A',
        category: 'concert',
        dateTime: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 40000,
        totalSeats: 10,
        availableSeats: 5,
      },
    });

    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-BOOK-PAST',
        name: 'Started Gig',
        venue: 'Club B',
        category: 'concert',
        dateTime: new Date(Date.now() - 60 * 60 * 1000),
        ticketPricePaise: 40000,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const unauthRes = await request(app)
      .post(`/api/events/${limitedEvent.id}/book`)
      .send({ tickets: 1 });
    expect(unauthRes.status).toBe(401);

    const oversellRes = await userAgent
      .post(`/api/events/${limitedEvent.id}/book`)
      .send({ tickets: 6 });
    expect(oversellRes.status).toBe(409);
    expect(oversellRes.body.message).toMatch(/seat|available/i);

    const notFoundRes = await userAgent
      .post('/api/events/nonexistent-id/book')
      .send({ tickets: 1 });
    expect(notFoundRes.status).toBe(404);

    const pastRes = await userAgent
      .post(`/api/events/${pastEvent.id}/book`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(409);
    expect(pastRes.body.message).toMatch(/started|past/i);

    const unchangedLimited = await prisma.event.findUniqueOrThrow({
      where: { id: limitedEvent.id },
    });
    const unchangedPast = await prisma.event.findUniqueOrThrow({
      where: { id: pastEvent.id },
    });
    expect(unchangedLimited.availableSeats).toBe(5);
    expect(unchangedPast.availableSeats).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });
});
