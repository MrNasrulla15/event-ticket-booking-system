import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createAuthenticatedAgent } from '../helpers/auth.helper';

const prisma = new PrismaClient();

describe('Booking concurrency safety (real SQLite)', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('prevents overselling when 10 users concurrently book 2 tickets each on a 5-seat event', async () => {
    const app = createApp();
    const agents = [];

    for (let i = 0; i < 10; i++) {
      agents.push(
        await createAuthenticatedAgent(
          app,
          prisma,
          'USER',
          `concurrent-user-${i}@example.com`
        )
      );
    }

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-CONCURRENT-5',
        name: 'Limited Capacity Jazz',
        venue: 'Intimate Room',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 100000,
        totalSeats: 5,
        availableSeats: 5,
      },
    });

    const responses = await Promise.all(
      agents.map((agent) =>
        agent.post(`/api/events/${event.id}/book`).send({ tickets: 2 })
      )
    );

    const statuses = responses.map((res) => res.status);
    const createdCount = statuses.filter((status) => status === 201).length;
    const conflictCount = statuses.filter((status) => status === 409).length;
    const serverErrorCount = statuses.filter((status) => status >= 500).length;

    expect(serverErrorCount).toBe(0);
    expect(createdCount).toBe(2);
    expect(conflictCount).toBe(8);

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(1);
    expect(updatedEvent.availableSeats).toBeGreaterThanOrEqual(0);

    const bookings = await prisma.booking.findMany({
      where: { eventId: event.id },
    });
    expect(bookings).toHaveLength(2);
    const totalBookedTickets = bookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalBookedTickets).toBe(4);
    expect(totalBookedTickets).toBeLessThanOrEqual(event.totalSeats);
  });

  it('allows only one winner when 6 users concurrently race for the final remaining seat', async () => {
    const app = createApp();
    const agents = [];

    for (let i = 0; i < 6; i++) {
      agents.push(
        await createAuthenticatedAgent(
          app,
          prisma,
          'USER',
          `last-seat-user-${i}@example.com`
        )
      );
    }

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-LAST-SEAT',
        name: 'Final Seat Show',
        venue: 'Studio B',
        category: 'theatre',
        dateTime: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 75000,
        totalSeats: 10,
        availableSeats: 1,
      },
    });

    const responses = await Promise.all(
      agents.map((agent) =>
        agent.post(`/api/events/${event.id}/book`).send({ tickets: 1 })
      )
    );

    const statuses = responses.map((res) => res.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(5);
    expect(statuses.filter((s) => s >= 500)).toHaveLength(0);

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(0);

    const bookings = await prisma.booking.findMany({
      where: { eventId: event.id },
    });
    expect(bookings).toHaveLength(1);
    expect(bookings[0].tickets).toBe(1);
  });
});
