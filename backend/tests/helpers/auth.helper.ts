import { expect } from 'vitest';
import request from 'supertest';
import { PrismaClient, Role } from '@prisma/client';
import { Express } from 'express';

/**
 * Registers, optionally promotes to ADMIN in SQLite, and logs in a test Supertest agent.
 */
export async function createAuthenticatedAgent(
  app: Express,
  prisma: PrismaClient,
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
