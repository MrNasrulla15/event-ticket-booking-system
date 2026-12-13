import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Frontend Authentication & Session Flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates login fields, toggles password visibility, shows 401 errors, and logs in with credentials', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'Authentication required' }, 401))
      .mockResolvedValueOnce(jsonResponse({ message: 'Invalid email or password' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          user: {
            id: 'user-1',
            name: 'Alice Johnson',
            email: 'alice@example.com',
            role: 'USER',
            createdAt: new Date().toISOString(),
          },
        })
      )
      .mockResolvedValueOnce(jsonResponse({ events: [] }));

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    const submitButton = await screen.findByRole('button', { name: /sign in/i });
    await user.click(submitButton);
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);
    expect(fetchMock).toHaveBeenCalledTimes(1); // Only initial /me check, not login

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(emailInput, 'alice@example.com');
    await user.type(passwordInput, 'WrongPass123!');
    await user.click(submitButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email or password'
    );

    await user.clear(passwordInput);
    await user.type(passwordInput, 'StrongPassword123!');
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/alice johnson/i)).toBeInTheDocument();
    });

    const loginCall = fetchMock.mock.calls[2];
    expect(String(loginCall[0])).toMatch(/\/api\/auth\/login$/);
    expect(loginCall[1]?.credentials).toBe('include');
  });

  it('validates registration password length, handles 409 conflict, and redirects to login on success', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'Authentication required' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ message: 'Email is already registered' }, 409)
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            user: {
              id: 'user-2',
              name: 'Bob Smith',
              email: 'bob@example.com',
              role: 'USER',
              createdAt: new Date().toISOString(),
            },
          },
          201
        )
      );

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    );

    const nameInput = await screen.findByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    const createBtn = screen.getByRole('button', { name: /create account/i });

    await user.type(nameInput, 'Bob Smith');
    await user.type(emailInput, 'bob@example.com');
    await user.type(passwordInput, 'short');
    await user.click(createBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(/8 characters/i);

    await user.clear(passwordInput);
    await user.type(passwordInput, 'StrongPassword123!');
    await user.click(createBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email is already registered'
    );

    await user.click(createBtn);

    expect(
      await screen.findByText(/account created/i)
    ).toBeInTheDocument();
  });

  it('enforces role-based admin navigation/access and logs out cleanly', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({
            user: {
              id: 'user-1',
              name: 'Standard User',
              email: 'user@example.com',
              role: 'USER',
              createdAt: new Date().toISOString(),
            },
          });
        }
        if (url.endsWith('/api/events')) {
          return jsonResponse({ events: [] });
        }
        if (url.endsWith('/api/auth/logout')) {
          return jsonResponse({ message: 'Logged out successfully' });
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    // Standard USER visiting /admin must not see Admin management UI.
    await waitFor(() => {
      expect(screen.getByText(/standard user/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /admin event management/i })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /log out/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /sign in/i })
      ).toBeInTheDocument();
    });

    const logoutCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/api/auth/logout')
    );
    expect(logoutCall).toBeDefined();
    expect(logoutCall![1]?.credentials).toBe('include');
  });

  it('prevents duplicate API requests when register or login forms submit twice before re-render', async () => {
    const user = userEvent.setup();
    let resolveRegister!: (res: Response) => void;
    const pendingRegister = new Promise<Response>((resolve) => {
      resolveRegister = resolve;
    });

    const registerFetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ message: 'Authentication required' }, 401);
        }
        if (url.endsWith('/api/auth/register') && init?.method === 'POST') {
          return pendingRegister;
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    );

    const nameInput = await screen.findByLabelText(/full name/i);
    await user.type(nameInput, 'Bob Smith');
    await user.type(screen.getByLabelText(/email address/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123!');

    const registerForm = screen
      .getByRole('button', { name: /create account/i })
      .closest('form') as HTMLFormElement;

    act(() => {
      fireEvent.submit(registerForm);
      fireEvent.submit(registerForm);
    });

    const registerCalls = registerFetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith('/api/auth/register')
    );
    expect(registerCalls).toHaveLength(1);

    resolveRegister(
      jsonResponse(
        {
          user: {
            id: 'user-2',
            name: 'Bob Smith',
            email: 'bob@example.com',
            role: 'USER',
            createdAt: new Date().toISOString(),
          },
        },
        201
      )
    );
    expect(await screen.findByText(/account created/i)).toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    let resolveLogin!: (res: Response) => void;
    const pendingLogin = new Promise<Response>((resolve) => {
      resolveLogin = resolve;
    });

    const loginFetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ message: 'Authentication required' }, 401);
        }
        if (url.endsWith('/api/auth/login') && init?.method === 'POST') {
          return pendingLogin;
        }
        if (url.endsWith('/api/events')) {
          return jsonResponse({ events: [] });
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    const loginEmail = await screen.findByLabelText(/email address/i);
    await user.type(loginEmail, 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123!');

    const loginForm = screen
      .getByRole('button', { name: /sign in/i })
      .closest('form') as HTMLFormElement;

    act(() => {
      fireEvent.submit(loginForm);
      fireEvent.submit(loginForm);
    });

    const loginCalls = loginFetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith('/api/auth/login')
    );
    expect(loginCalls).toHaveLength(1);

    resolveLogin(
      jsonResponse({
        user: {
          id: 'user-1',
          name: 'Alice Johnson',
          email: 'alice@example.com',
          role: 'USER',
          createdAt: new Date().toISOString(),
        },
      })
    );
    expect(await screen.findByText(/alice johnson/i)).toBeInTheDocument();
  });
});
