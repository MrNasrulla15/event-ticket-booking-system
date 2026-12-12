import { createStandardUser, PublicUser } from '../repositories/user.repository';
import { hashPassword } from '../utils/password';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Registers a new standard user by hashing their password before persistence.
 */
export async function registerUser(
  input: RegisterUserInput
): Promise<PublicUser> {
  const passwordHash = await hashPassword(input.password);

  return createStandardUser({
    name: input.name,
    email: input.email,
    passwordHash,
  });
}
