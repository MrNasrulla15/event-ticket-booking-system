import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
}

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

/**
 * Persists a new standard USER account and returns only safe public user fields.
 */
export async function createStandardUser(
  input: CreateUserInput
): Promise<PublicUser> {
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: 'USER',
    },
    select: publicUserSelect,
  });
}
