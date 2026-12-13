import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const STANDARD_USER = {
  id: 'user-1',
  name: 'Alice Johnson',
  email: 'alice@example.com',
  role: 'USER',
  createdAt: new Date().toISOString(),
};

const UPCOMING_EVENT = {
  id: 'evt-1',
  eventCode: 'EVT-CON-101',
  name: 'Midnight Echoes Live Concert',
  venue: 'NSCI Dome, Mumbai',
  category: 'concert',
  description: 'An open-air live music showcase.',
  imageUrl: 'https://example.com/concert.jpg',
  dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPricePaise: 149900,
  totalSeats: 200,
  availableSeats: 10,
};

const SOLD_OUT_EVENT = {
  ...UPCOMING_EVENT,
  id: 'evt-soldout',
  availableSeats: 0,
};

describe('Event Details, Ticket Booking & My Bookings Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads event details, calculates live INR total, books tickets, and displays confirmation', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: STANDARD_USER });
        }
        if (url.endsWith('/api/events/evt-1')) {
          return jsonResponse({ event: UPCOMING_EVENT });
        }
        if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
          return jsonResponse(
            {
              booking: {
                id: 'bk-new-1',
                userId: 'user-1',
                eventId: 'evt-1',
                tickets: 3,
                unitPricePaise: 149900,
                totalPricePaise: 449700,
                bookingTime: new Date().toISOString(),
                status: 'CONFIRMED',
              },
            },
            201
          );
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: 'Midnight Echoes Live Concert' })
    ).toBeInTheDocument();
    expect(screen.getByText(/10 seats available/i)).toBeInTheDocument();
    expect(screen.getByText(/₹1,499\s+per ticket/i)).toBeInTheDocument();
    expect(screen.getAllByText(/₹1,499/).length).toBeGreaterThanOrEqual(2);

    const quantityInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(quantityInput);
    await user.type(quantityInput, '3');

    expect(screen.getByText(/₹4,497/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /booking confirmed/i
    );
    expect(screen.getByText(/bk-new-1/i)).toBeInTheDocument();
    expect(screen.getByText(/7 seats available/i)).toBeInTheDocument();

    const bookCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/api/events/evt-1/book')
    );
    expect(bookCall).toBeDefined();
    expect(bookCall![1]?.credentials).toBe('include');
    expect(JSON.parse(String(bookCall![1]?.body))).toEqual({ tickets: 3 });
  });

  it('disables booking when sold out and shows error feedback when booking fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: STANDARD_USER });
      }
      if (url.endsWith('/api/events/evt-soldout')) {
        return jsonResponse({ event: SOLD_OUT_EVENT });
      }
      if (url.endsWith('/api/events/evt-1')) {
        return jsonResponse({ event: UPCOMING_EVENT });
      }
      if (url.endsWith('/api/events/evt-1/book')) {
        return jsonResponse({ message: 'Insufficient seats available' }, 409);
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/events/evt-soldout']}>
        <App />
      </MemoryRouter>
    );

    const disabledBtn = await screen.findByRole('button', {
      name: /sold out|confirm booking/i,
    });
    expect(disabledBtn).toBeDisabled();
    unmount();

    render(
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <App />
      </MemoryRouter>
    );

    const bookBtn = await screen.findByRole('button', {
      name: /confirm booking/i,
    });
    await user.click(bookBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Insufficient seats available'
    );
  });

  it('lists My Bookings, confirms before cancelling eligible booking, and updates status', async () => {
    const user = userEvent.setup();
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: STANDARD_USER });
        }
        if (url.endsWith('/api/bookings/me')) {
          return jsonResponse({
            bookings: [
              {
                id: 'bk-1',
                userId: 'user-1',
                eventId: 'evt-1',
                tickets: 2,
                unitPricePaise: 149900,
                totalPricePaise: 299800,
                bookingTime: new Date().toISOString(),
                status: 'CONFIRMED',
                event: {
                  id: 'evt-1',
                  eventCode: 'EVT-CON-101',
                  name: 'Midnight Echoes Live Concert',
                  venue: 'NSCI Dome, Mumbai',
                  category: 'concert',
                  dateTime: futureDate,
                },
              },
              {
                id: 'bk-2',
                userId: 'user-1',
                eventId: 'evt-2',
                tickets: 1,
                unitPricePaise: 85000,
                totalPricePaise: 85000,
                bookingTime: new Date().toISOString(),
                status: 'CANCELLED',
                event: {
                  id: 'evt-2',
                  eventCode: 'EVT-THT-404',
                  name: 'The Glass Pavilion',
                  venue: 'Prithvi Theatre, Mumbai',
                  category: 'theatre',
                  dateTime: futureDate,
                },
              },
            ],
          });
        }
        if (url.endsWith('/api/bookings/bk-1/cancel') && init?.method === 'POST') {
          return jsonResponse({
            booking: {
              id: 'bk-1',
              userId: 'user-1',
              eventId: 'evt-1',
              tickets: 2,
              unitPricePaise: 149900,
              totalPricePaise: 299800,
              bookingTime: new Date().toISOString(),
              status: 'CANCELLED',
            },
          });
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Midnight Echoes Live Concert')
    ).toBeInTheDocument();
    expect(screen.getByText('The Glass Pavilion')).toBeInTheDocument();
    expect(screen.getByText(/₹2,998/)).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', {
      name: /^cancel booking$/i,
    });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    // Confirmation prompt appears before calling backend /cancel
    expect(
      screen.getByRole('button', { name: /confirm cancellation/i })
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/cancel'))
    ).toBe(false);

    await user.click(
      screen.getByRole('button', { name: /confirm cancellation/i })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /^cancel booking$/i })
      ).not.toBeInTheDocument();
    });

    const cancelCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/api/bookings/bk-1/cancel')
    );
    expect(cancelCall).toBeDefined();
    expect(cancelCall![1]?.credentials).toBe('include');
  });

  it('prevents duplicate bookings on rapid or repeated Confirm Booking clicks until booking more', async () => {
    const user = userEvent.setup();
    let resolveBook!: (res: Response) => void;
    const pendingBookPromise = new Promise<Response>((resolve) => {
      resolveBook = resolve;
    });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: STANDARD_USER });
        }
        if (url.endsWith('/api/events/evt-1')) {
          return jsonResponse({ event: UPCOMING_EVENT });
        }
        if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
          return pendingBookPromise;
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: 'Midnight Echoes Live Concert' })
    ).toBeInTheDocument();

    const confirmButton = screen.getByRole('button', { name: /confirm booking/i });

    // Rapid double/triple click in the same tick before React re-renders disabled state
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      const bookCalls = fetchMock.mock.calls.filter(([url]) =>
        String(url).endsWith('/api/events/evt-1/book')
      );
      expect(bookCalls).toHaveLength(1);
    });

    resolveBook(
      jsonResponse(
        {
          booking: {
            id: 'bk-once-1',
            userId: STANDARD_USER.id,
            eventId: UPCOMING_EVENT.id,
            tickets: 1,
            unitPricePaise: 149900,
            totalPricePaise: 149900,
            bookingTime: new Date().toISOString(),
            status: 'CONFIRMED',
          },
        },
        201
      )
    );

    expect(await screen.findByRole('status')).toHaveTextContent(/bk-once-1/i);
    expect(
      screen.queryByRole('button', { name: /confirm booking/i })
    ).not.toBeInTheDocument();

    const bookMoreButton = screen.getByRole('button', {
      name: /book more tickets/i,
    });
    await user.click(bookMoreButton);

    expect(
      screen.getByRole('button', { name: /confirm booking/i })
    ).toBeInTheDocument();
  });
});
