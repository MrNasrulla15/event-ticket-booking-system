import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient, Role } from '@prisma/client';
import { createApp } from '../../src/app';

const prisma = new PrismaClient();

async function createAuthenticatedAgent(
  app: ReturnType<typeof createApp>,
  role: Role,
  email: string
) {
  const agent = request.agent(app);
  const password = 'StrongPassword123!';

  const registerRes = await agent.post('/api/auth/register').send({
    name: role === 'ADMIN' ? 'Admin User' : 'Standard User',
    email,
    password,
  });
  expect(registerRes.status).toBe(201);

  if (role === 'ADMIN') {
    await prisma.user.update({
      where: { id: registerRes.body.user.id },
      data: { role: 'ADMIN' },
    });
  }

  const loginRes = await agent.post('/api/auth/login').send({
    email,
    password,
  });
  expect(loginRes.status).toBe(200);

  return agent;
}

describe('POST /api/events', () => {
  beforeEach(async () => {
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows ADMIN to create an event and persists it in SQLite with availableSeats equal to totalSeats', async () => {
    const app = createApp();
    const adminAgent = await createAuthenticatedAgent(
      app,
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
});
