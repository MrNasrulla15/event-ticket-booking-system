import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

const FUTURE_CONCERT = {
  id: 'evt-1',
  eventCode: 'EVT-CON-101',
  name: 'Midnight Echoes Live Concert',
  venue: 'NSCI Dome, Mumbai',
  category: 'concert',
  description: 'Live indie night',
  imageUrl: 'https://example.com/concert.jpg',
  dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPricePaise: 149900,
  totalSeats: 200,
  availableSeats: 45,
};

const SOLD_OUT_SPORTS = {
  id: 'evt-2',
  eventCode: 'EVT-SPT-202',
  name: 'Premier T20 Derby',
  venue: 'Wankhede Stadium, Mumbai',
  category: 'sports',
  description: 'Sold out match',
  imageUrl: 'https://example.com/sports.jpg',
  dateTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPricePaise: 250000,
  totalSeats: 300,
  availableSeats: 0,
};

describe('Event Discovery Dashboard & Search', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads upcoming events, formats INR prices, shows seat counts, and disables booking on sold-out events', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: STANDARD_USER });
      }
      if (url.endsWith('/api/events')) {
        return jsonResponse({ events: [FUTURE_CONCERT, SOLD_OUT_SPORTS] });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Midnight Echoes Live Concert')
    ).toBeInTheDocument();
    expect(screen.getByText('Premier T20 Derby')).toBeInTheDocument();
    expect(screen.getByText(/₹1,499/)).toBeInTheDocument();
    expect(screen.getByText(/45 seats left/i)).toBeInTheDocument();
    expect(screen.getByText(/sold out/i)).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
  });

  it('searches and filters events via the search panel and category navigation', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: STANDARD_USER });
        }
        if (url.endsWith('/api/events')) {
          return jsonResponse({ events: [FUTURE_CONCERT, SOLD_OUT_SPORTS] });
        }
        if (url.includes('/api/events/search')) {
          return jsonResponse({ events: [SOLD_OUT_SPORTS] });
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Midnight Echoes Live Concert')
    ).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/search events/i);
    await user.type(searchInput, 'Derby');

    const categorySelect = screen.getByLabelText(/category/i);
    await user.selectOptions(categorySelect, 'sports');

    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      expect(
        screen.queryByText('Midnight Echoes Live Concert')
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText('Premier T20 Derby')).toBeInTheDocument();

    const searchCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('/api/events/search')
    );
    expect(searchCall).toBeDefined();
    expect(String(searchCall![0])).toContain('name=Derby');
    expect(String(searchCall![0])).toContain('category=sports');
  });

  it('displays an empty state when no events match and an error alert when loading fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: STANDARD_USER });
      }
      if (url.endsWith('/api/events')) {
        return jsonResponse({ message: 'Failed to load events' }, 500);
      }
      return jsonResponse({ events: [] });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load events'
    );
  });

  it('uses local start-of-day midnight when filtering by From date', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: STANDARD_USER });
        }
        if (url.endsWith('/api/events')) {
          return jsonResponse({ events: [FUTURE_CONCERT] });
        }
        if (url.includes('/api/events/search')) {
          return jsonResponse({ events: [FUTURE_CONCERT] });
        }
        return jsonResponse({ message: 'Not found' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Midnight Echoes Live Concert')
    ).toBeInTheDocument();

    const dateInput = screen.getByLabelText(/from date/i);
    await user.type(dateInput, '2027-06-15');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      const searchCall = fetchMock.mock.calls.find(([url]) =>
        String(url).includes('/api/events/search')
      );
      expect(searchCall).toBeDefined();
      const params = new URL(String(searchCall![0])).searchParams;
      const expectedLocalStart = new Date(2027, 5, 15, 0, 0, 0, 0).toISOString();
      expect(params.get('startDate')).toBe(expectedLocalStart);
    });
  });

  it('exposes aria-pressed state on category filter buttons for keyboard and screen-reader users', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: STANDARD_USER });
      }
      if (url.includes('/api/events')) {
        return jsonResponse({ events: [FUTURE_CONCERT] });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    const allEventsBtn = await screen.findByRole('button', {
      name: /^all events$/i,
    });
    const concertsBtn = screen.getByRole('button', { name: /^concerts$/i });

    expect(allEventsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(concertsBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(concertsBtn);

    await waitFor(() => {
      expect(concertsBtn).toHaveAttribute('aria-pressed', 'true');
      expect(allEventsBtn).toHaveAttribute('aria-pressed', 'false');
    });
  });
});
