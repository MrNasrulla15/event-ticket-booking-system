import {
  createStandardUser,
  findUserByEmail,
  PublicUser,
} from '../repositories/user.repository';
import { ConflictError } from '../utils/errors';
import { hashPassword } from '../utils/password';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Registers a new standard user by checking uniqueness and hashing their password.
 */
export async function registerUser(
  input: RegisterUserInput
): Promise<PublicUser> {
  const existingUser = await findUserByEmail(input.email);
  if (existingUser) {
    throw new ConflictError('Email is already registered');
  }

  const passwordHash = await hashPassword(input.password);

  return createStandardUser({
    name: input.name,
    email: input.email,
    passwordHash,
  });
}
