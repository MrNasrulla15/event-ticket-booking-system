import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';

const prisma = new PrismaClient();

async function createUserAgent(app: ReturnType<typeof createApp>) {
  const agent = request.agent(app);
  const credentials = {
    name: 'Event Explorer',
    email: 'explorer@example.com',
    password: 'StrongPassword123!',
  };

  await agent.post('/api/auth/register').send(credentials);
  await agent.post('/api/auth/login').send({
    email: credentials.email,
    password: credentials.password,
  });

  return agent;
}

describe('GET /api/events and GET /api/events/search', () => {
  beforeEach(async () => {
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests to GET /api/events and GET /api/events/search with 401', async () => {
    const app = createApp();

    const listRes = await request(app).get('/api/events');
    expect(listRes.status).toBe(401);

    const searchRes = await request(app).get('/api/events/search?name=rock');
    expect(searchRes.status).toBe(401);
  });

  it('returns only upcoming events sorted chronologically from GET /api/events', async () => {
    const app = createApp();
    const userAgent = await createUserAgent(app);

    const now = Date.now();
    const pastDate = new Date(now - 24 * 60 * 60 * 1000);
    const laterDate = new Date(now + 10 * 24 * 60 * 60 * 1000);
    const soonerDate = new Date(now + 2 * 24 * 60 * 60 * 1000);

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-PAST',
          name: 'Past Gala',
          venue: 'Old Hall',
          category: 'theatre',
          dateTime: pastDate,
          ticketPricePaise: 50000,
          totalSeats: 100,
          availableSeats: 100,
        },
        {
          eventCode: 'EVT-LATER',
          name: 'Later Conference',
          venue: 'Tech Park',
          category: 'conference',
          dateTime: laterDate,
          ticketPricePaise: 150000,
          totalSeats: 200,
          availableSeats: 200,
        },
        {
          eventCode: 'EVT-SOONER',
          name: 'Sooner Concert',
          venue: 'City Arena',
          category: 'concert',
          dateTime: soonerDate,
          ticketPricePaise: 100000,
          totalSeats: 150,
          availableSeats: 150,
        },
      ],
    });

    const response = await userAgent.get('/api/events');

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(2);
    expect(
      response.body.events.map((event: { eventCode: string }) => event.eventCode)
    ).toEqual(['EVT-SOONER', 'EVT-LATER']);
  });

  it('filters upcoming events by name, venue, category, date range, and price range via GET /api/events/search', async () => {
    const app = createApp();
    const userAgent = await createUserAgent(app);

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-PAST-ROCK',
          name: 'Past Rock Show',
          venue: 'Mumbai Arena',
          category: 'concert',
          dateTime: new Date(now - 2 * day),
          ticketPricePaise: 80000,
          totalSeats: 100,
          availableSeats: 100,
        },
        {
          eventCode: 'EVT-INDIE-MUM',
          name: 'Indie Rock Night',
          venue: 'NSCI Dome, Mumbai',
          category: 'concert',
          dateTime: new Date(now + 3 * day),
          ticketPricePaise: 100000,
          totalSeats: 200,
          availableSeats: 200,
        },
        {
          eventCode: 'EVT-TECH-BLR',
          name: 'Cloud Summit',
          venue: 'BIEC, Bengaluru',
          category: 'conference',
          dateTime: new Date(now + 6 * day),
          ticketPricePaise: 250000,
          totalSeats: 300,
          availableSeats: 300,
        },
        {
          eventCode: 'EVT-CRICKET-MUM',
          name: 'T20 Final',
          venue: 'Wankhede, Mumbai',
          category: 'sports',
          dateTime: new Date(now + 15 * day),
          ticketPricePaise: 180000,
          totalSeats: 500,
          availableSeats: 500,
        },
      ],
    });

    const byNameRes = await userAgent.get('/api/events/search?name=rock');
    expect(byNameRes.status).toBe(200);
    expect(
      byNameRes.body.events.map((e: { eventCode: string }) => e.eventCode)
    ).toEqual(['EVT-INDIE-MUM']);

    const byVenueAndCategoryRes = await userAgent.get(
      '/api/events/search?venue=mumbai&category=sports'
    );
    expect(byVenueAndCategoryRes.status).toBe(200);
    expect(
      byVenueAndCategoryRes.body.events.map(
        (e: { eventCode: string }) => e.eventCode
      )
    ).toEqual(['EVT-CRICKET-MUM']);

    const startDate = new Date(now + 2 * day).toISOString();
    const endDate = new Date(now + 10 * day).toISOString();
    const byDateAndPriceRes = await userAgent.get(
      `/api/events/search?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&minPricePaise=150000&maxPricePaise=300000`
    );
    expect(byDateAndPriceRes.status).toBe(200);
    expect(
      byDateAndPriceRes.body.events.map((e: { eventCode: string }) => e.eventCode)
    ).toEqual(['EVT-TECH-BLR']);
  });
});
