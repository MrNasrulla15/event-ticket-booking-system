import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';

const prisma = new PrismaClient();

describe('GET /api/bookings/me', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns only the logged-in user bookings (including cancelled) and rejects unauthenticated requests', async () => {
    const app = createApp();
    const userAAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'user-a@example.com'
    );
    const userBAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'USER',
      'user-b@example.com'
    );

    const meARes = await userAAgent.get('/api/auth/me');
    const userAId = meARes.body.user.id as string;

    const event1 = await prisma.event.create({
      data: {
        eventCode: 'EVT-HIST-01',
        name: 'Symphony Night',
        venue: 'Royal Hall',
        category: 'concert',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 120000,
        totalSeats: 100,
        availableSeats: 100,
      },
    });
    const event2 = await prisma.event.create({
      data: {
        eventCode: 'EVT-HIST-02',
        name: 'Tech Expo',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 80000,
        totalSeats: 100,
        availableSeats: 100,
      },
    });

    const bookARes = await userAAgent
      .post(`/api/events/${event1.id}/book`)
      .send({ tickets: 2 });
    expect(bookARes.status).toBe(201);

    const bookBRes = await userBAgent
      .post(`/api/events/${event2.id}/book`)
      .send({ tickets: 1 });
    expect(bookBRes.status).toBe(201);

    // Seed a historical cancelled booking for User A to ensure history includes cancelled records.
    await prisma.booking.create({
      data: {
        userId: userAId,
        eventId: event2.id,
        tickets: 3,
        unitPricePaise: 80000,
        totalPricePaise: 240000,
        status: 'CANCELLED',
      },
    });

    const unauthRes = await request(app).get('/api/bookings/me');
    expect(unauthRes.status).toBe(401);

    const historyRes = await userAAgent.get('/api/bookings/me');

    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings).toHaveLength(2);
    expect(
      historyRes.body.bookings.every(
        (booking: { userId: string }) => booking.userId === userAId
      )
    ).toBe(true);

    const statuses = historyRes.body.bookings.map(
      (b: { status: string }) => b.status
    );
    expect(statuses).toContain('CONFIRMED');
    expect(statuses).toContain('CANCELLED');

    const confirmedBooking = historyRes.body.bookings.find(
      (b: { status: string }) => b.status === 'CONFIRMED'
    );
    expect(confirmedBooking.event).toMatchObject({
      id: event1.id,
      eventCode: 'EVT-HIST-01',
      name: 'Symphony Night',
      venue: 'Royal Hall',
    });
  });

  it('preserves historical unitPricePaise and totalPricePaise after an admin increases the event ticket price', async () => {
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
      'buyer@example.com'
    );

    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const createRes = await adminAgent.post('/api/events').send({
      eventCode: 'EVT-PRICE-LOCK',
      name: 'Dynamic Price Concert',
      venue: 'Arena X',
      category: 'concert',
      dateTime: futureDate.toISOString(),
      ticketPricePaise: 100000,
      totalSeats: 100,
    });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.event.id as string;

    const bookRes = await userAgent
      .post(`/api/events/${eventId}/book`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);

    const updatePriceRes = await adminAgent.put(`/api/events/${eventId}`).send({
      eventCode: 'EVT-PRICE-LOCK',
      name: 'Dynamic Price Concert',
      venue: 'Arena X',
      category: 'concert',
      dateTime: futureDate.toISOString(),
      ticketPricePaise: 250000,
      totalSeats: 100,
    });
    expect(updatePriceRes.status).toBe(200);

    const historyRes = await userAgent.get('/api/bookings/me');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings).toHaveLength(1);
    expect(historyRes.body.bookings[0]).toMatchObject({
      tickets: 2,
      unitPricePaise: 100000,
      totalPricePaise: 200000,
      status: 'CONFIRMED',
    });
  });
});
