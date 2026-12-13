import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';

const prisma = new PrismaClient();

describe('DELETE /api/events/:id', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows ADMIN to delete an event with zero booking history', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-DEL-01',
        name: 'Deletable Event',
        venue: 'Hall Z',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 50000,
        totalSeats: 100,
        availableSeats: 100,
      },
    });

    const response = await adminAgent.delete(`/api/events/${event.id}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBeTruthy();

    const deleted = await prisma.event.findUnique({ where: { id: event.id } });
    expect(deleted).toBeNull();
  });

  it('rejects deleting an event that has booking history with 409 Conflict', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
      prisma,
      'ADMIN',
      'admin@example.com'
    );

    const customer = await prisma.user.create({
      data: {
        name: 'Booker User',
        email: 'booker@example.com',
        passwordHash: 'hashed-password-placeholder',
        role: 'USER',
      },
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-DEL-LOCKED',
        name: 'Booked Event',
        venue: 'Main Arena',
        category: 'sports',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 100000,
        totalSeats: 50,
        availableSeats: 48,
      },
    });

    await prisma.booking.create({
      data: {
        userId: customer.id,
        eventId: event.id,
        tickets: 2,
        unitPricePaise: 100000,
        totalPricePaise: 200000,
        status: 'CANCELLED',
      },
    });

    const response = await adminAgent.delete(`/api/events/${event.id}`);

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/booking/i);

    const stillExists = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(stillExists).not.toBeNull();
  });

  it('forbids standard USER with 403 and returns 404 for nonexistent events', async () => {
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
        eventCode: 'EVT-DEL-AUTH',
        name: 'Protected Event',
        venue: 'Hall B',
        category: 'theatre',
        dateTime: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 75000,
        totalSeats: 40,
        availableSeats: 40,
      },
    });

    const forbiddenRes = await userAgent.delete(`/api/events/${event.id}`);
    expect(forbiddenRes.status).toBe(403);

    const notFoundRes = await adminAgent.delete('/api/events/nonexistent-id');
    expect(notFoundRes.status).toBe(404);
  });
});
