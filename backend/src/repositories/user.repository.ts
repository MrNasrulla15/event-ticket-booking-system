import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError } from '../utils/errors';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface AuthUserRecord extends PublicUser {
  passwordHash: string;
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
 * Finds a public user summary by primary ID.
 */
export async function findUserById(id: string): Promise<PublicUser | null> {
  return prisma.user.findUnique({
    where: { id },
    select: publicUserSelect,
  });
}

/**
 * Finds a public user summary by unique email address.
 */
export async function findUserByEmail(email: string): Promise<PublicUser | null> {
  return prisma.user.findUnique({
    where: { email },
    select: publicUserSelect,
  });
}

/**
 * Finds a user record including passwordHash strictly for login verification.
 */
export async function findUserForAuthByEmail(
  email: string
): Promise<AuthUserRecord | null> {
  return prisma.user.findUnique({
    where: { email },
    select: {
      ...publicUserSelect,
      passwordHash: true,
    },
  });
}

/**
 * Persists a new standard USER account and returns only safe public user fields.
 */
export async function createStandardUser(
  input: CreateUserInput
): Promise<PublicUser> {
  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: 'USER',
      },
      select: publicUserSelect,
    });
  } catch (error) {
    // Handle SQLite unique constraint race conditions cleanly as 409 Conflict.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError('Email is already registered');
    }
    throw error;
  }
}
