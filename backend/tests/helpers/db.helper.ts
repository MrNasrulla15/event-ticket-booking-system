import { PrismaClient } from '@prisma/client';

/**
 * Deletes test records in foreign-key-safe order (Booking -> Event -> User)
 * so every test suite stays isolated regardless of Vitest execution order.
 */
export async function cleanDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
