import {
  createStandardUser,
  findUserByEmail,
  findUserById,
  findUserForAuthByEmail,
  PublicUser,
} from '../repositories/user.repository';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { signAccessToken } from '../utils/jwt';
import { hashPassword, verifyPassword } from '../utils/password';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginUserInput {
  email: string;
  password: string;
}

export interface LoginResult {
  user: PublicUser;
  accessToken: string;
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

/**
 * Authenticates credentials and returns a safe public user plus signed JWT.
 */
export async function loginUser(input: LoginUserInput): Promise<LoginResult> {
  const authRecord = await findUserForAuthByEmail(input.email);
  if (!authRecord) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isPasswordValid = await verifyPassword(
    input.password,
    authRecord.passwordHash
  );
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const { passwordHash: _passwordHash, ...publicUser } = authRecord;
  const accessToken = signAccessToken({
    sub: publicUser.id,
    role: publicUser.role,
  });

  return { user: publicUser, accessToken };
}

/**
 * Returns the authenticated user's public profile from persistent storage.
 */
export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user) {
    throw new UnauthorizedError('Authentication required');
  }

  return user;
}
