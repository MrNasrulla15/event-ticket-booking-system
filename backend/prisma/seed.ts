import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { hashPassword } from '../src/utils/password';

const prisma = new PrismaClient();

const seedEnvSchema = z.object({
  SEED_ADMIN_NAME: z.string().trim().min(1).default('Platform Admin'),
  SEED_ADMIN_EMAIL: z
    .string({ required_error: 'SEED_ADMIN_EMAIL is required for seeding' })
    .trim()
    .toLowerCase()
    .email('SEED_ADMIN_EMAIL must be a valid email'),
  SEED_ADMIN_PASSWORD: z
    .string({ required_error: 'SEED_ADMIN_PASSWORD is required for seeding' })
    .min(8, 'SEED_ADMIN_PASSWORD must be at least 8 characters long'),
});

const SAMPLE_EVENTS = [
  {
    eventCode: 'EVT-CON-101',
    name: 'Midnight Echoes Live Concert',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    description:
      'An open-air indie and electronic concert featuring live visual ensembles and acoustic sets.',
    imageUrl:
      'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1200&q=80',
    daysFromNow: 7,
    ticketPricePaise: 149900,
    totalSeats: 250,
  },
  {
    eventCode: 'EVT-TECH-202',
    name: 'Craftsmanship & Cloud Architecture Summit',
    venue: 'BIEC Convention Hall, Bengaluru',
    category: 'conference',
    description:
      'Full-day engineering conference focused on clean architecture, TDD, and resilient distributed systems.',
    imageUrl:
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    daysFromNow: 12,
    ticketPricePaise: 249900,
    totalSeats: 180,
  },
  {
    eventCode: 'EVT-SPT-303',
    name: 'Premier T20 Floodlight Clash',
    venue: 'Wankhede Stadium, Mumbai',
    category: 'sports',
    description:
      'High-stakes evening cricket fixture under the floodlights with fan-zone access.',
    imageUrl:
      'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
    daysFromNow: 18,
    ticketPricePaise: 199900,
    totalSeats: 400,
  },
  {
    eventCode: 'EVT-THT-404',
    name: 'The Glass Pavilion — Stage Drama',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre',
    description:
      'An intimate contemporary play exploring memory, ambition, and family bonds.',
    imageUrl:
      'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80',
    daysFromNow: 10,
    ticketPricePaise: 85000,
    totalSeats: 90,
  },
  {
    eventCode: 'EVT-CON-505',
    name: 'Classical & Fusion Symphony Night',
    venue: 'NCPA Tata Theatre, Mumbai',
    category: 'concert',
    description:
      'A curated 90-minute orchestral fusion performance with guest vocalists.',
    imageUrl:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    daysFromNow: 24,
    ticketPricePaise: 175000,
    totalSeats: 140,
  },
];

async function main(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid seed environment configuration: ${details}`);
  }

  const { SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } =
    parsed.data;
  const passwordHash = await hashPassword(SEED_ADMIN_PASSWORD);

  const admin = await prisma.user.upsert({
    where: { email: SEED_ADMIN_EMAIL },
    update: {
      name: SEED_ADMIN_NAME,
      passwordHash,
      role: 'ADMIN',
    },
    create: {
      name: SEED_ADMIN_NAME,
      email: SEED_ADMIN_EMAIL,
      passwordHash,
      role: 'ADMIN',
    },
    select: { id: true, email: true, role: true },
  });

  console.log(`Seeded admin user: ${admin.email} (${admin.role})`);

  const dayMs = 24 * 60 * 60 * 1000;
  for (const item of SAMPLE_EVENTS) {
    const dateTime = new Date(Date.now() + item.daysFromNow * dayMs);
    await prisma.event.upsert({
      where: { eventCode: item.eventCode },
      update: {},
      create: {
        eventCode: item.eventCode,
        name: item.name,
        venue: item.venue,
        category: item.category,
        description: item.description,
        imageUrl: item.imageUrl,
        dateTime,
        ticketPricePaise: item.ticketPricePaise,
        totalSeats: item.totalSeats,
        availableSeats: item.totalSeats,
      },
    });
  }

  console.log(`Seeded ${SAMPLE_EVENTS.length} sample upcoming events.`);
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
