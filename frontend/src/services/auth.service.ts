import { apiRequest } from './api';
import { User } from '../types/api';

interface UserResponse {
  user: User;
}

export async function fetchCurrentUser(): Promise<User> {
  const data = await apiRequest<UserResponse>('/api/auth/me');
  return data.user;
}

export async function loginRequest(credentials: {
  email: string;
  password: string;
}): Promise<User> {
  const data = await apiRequest<UserResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  return data.user;
}

export async function registerRequest(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<User> {
  const data = await apiRequest<UserResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function logoutRequest(): Promise<void> {
  await apiRequest<{ message: string }>('/api/auth/logout', {
    method: 'POST',
  });
}
