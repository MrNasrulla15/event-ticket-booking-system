import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

const adminUser = {
  id: 'admin-1',
  name: 'Platform Admin',
  email: 'admin@eventhub.local',
  role: 'ADMIN' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const normalUser = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'USER' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const existingEvents = [
  {
    id: 'evt-1',
    eventCode: 'CONC-101',
    name: 'Midnight Echoes Live',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert' as const,
    description: 'Live tour.',
    imageUrl: null,
    dateTime: '2027-06-15T19:30:00.000Z',
    ticketPricePaise: 149900,
    totalSeats: 100,
    availableSeats: 80,
  },
  {
    id: 'evt-2',
    eventCode: 'CONF-202',
    name: 'Tech Craft Summit',
    venue: 'BIEC, Bengaluru',
    category: 'conference' as const,
    description: 'Software craftsmanship talks.',
    imageUrl: null,
    dateTime: '2027-07-20T09:30:00.000Z',
    ticketPricePaise: 250000,
    totalSeats: 150,
    availableSeats: 150,
  },
];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Admin Event Management Dashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows admin to create a new event converting INR rupees to paise', async () => {
    const user = userEvent.setup();
    const createdEvent = {
      id: 'evt-3',
      eventCode: 'THTR-303',
      name: 'Classical Evening',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre' as const,
      description: 'Evening play.',
      imageUrl: null,
      dateTime: '2027-08-10T18:00:00.000Z',
      ticketPricePaise: 79900,
      totalSeats: 200,
      availableSeats: 200,
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: adminUser });
        }
        if (url.endsWith('/api/events') && method === 'GET') {
          return jsonResponse({ events: existingEvents });
        }
        if (url.endsWith('/api/events') && method === 'POST') {
          return jsonResponse({ event: createdEvent }, 201);
        }
        return jsonResponse({ message: 'Unexpected request' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: /admin event management/i })
    ).toBeInTheDocument();
    expect(await screen.findByText('Midnight Echoes Live')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /new event/i }));

    await user.type(screen.getByLabelText(/event code/i), 'thtr-303');
    await user.type(screen.getByLabelText(/event name/i), 'Classical Evening');
    await user.type(
      screen.getByLabelText(/venue/i),
      'Prithvi Theatre, Mumbai'
    );
    await user.selectOptions(screen.getByLabelText(/category/i), 'theatre');
    await user.type(screen.getByLabelText(/date & time/i), '2027-08-10T18:00');
    await user.type(screen.getByLabelText(/ticket price \(inr\)/i), '799');
    await user.type(screen.getByLabelText(/total seats/i), '200');
    await user.type(screen.getByLabelText(/description/i), 'Evening play.');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByText('Classical Evening')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/created/i);

    const postCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith('/api/events') && init?.method === 'POST'
    );
    expect(postCall).toBeDefined();
    expect(postCall![1]?.credentials).toBe('include');
    const payload = JSON.parse(String(postCall![1]?.body));
    expect(payload).toMatchObject({
      eventCode: 'THTR-303',
      name: 'Classical Evening',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      ticketPricePaise: 79900,
      totalSeats: 200,
      description: 'Evening play.',
    });
    expect(new Date(payload.dateTime).toString()).not.toBe('Invalid Date');
  });

  it('allows admin to edit an event and shows 409 error if reducing seats below reserved tickets', async () => {
    const user = userEvent.setup();
    let putCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: adminUser });
      }
      if (url.endsWith('/api/events') && method === 'GET') {
        return jsonResponse({ events: existingEvents });
      }
      if (url.endsWith('/api/events/evt-1') && method === 'PUT') {
        putCount += 1;
        if (putCount === 1) {
          return jsonResponse(
            { message: 'Cannot reduce total seats below 20 reserved tickets' },
            409
          );
        }
        return jsonResponse({
          event: {
            ...existingEvents[0],
            name: 'Midnight Echoes Finale',
            totalSeats: 120,
            availableSeats: 100,
          },
        });
      }
      return jsonResponse({ message: 'Unexpected request' }, 404);
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    const targetTitle = await screen.findByText('Midnight Echoes Live');
    const row = targetTitle.closest('tr') ?? targetTitle.closest('article');
    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole('button', { name: /^edit$/i })
    );

    const seatsInput = screen.getByLabelText(/total seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '10');
    await user.click(screen.getByRole('button', { name: /update event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot reduce total seats below 20 reserved tickets/i
    );

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Midnight Echoes Finale');
    await user.clear(seatsInput);
    await user.type(seatsInput, '120');
    await user.click(screen.getByRole('button', { name: /update event/i }));

    expect(await screen.findByText('Midnight Echoes Finale')).toBeInTheDocument();
  });

  it('allows admin to add seats and delete eligible events, handling 409 deletion conflicts', async () => {
    const user = userEvent.setup();

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: adminUser });
        }
        if (url.endsWith('/api/events') && method === 'GET') {
          return jsonResponse({ events: existingEvents });
        }
        if (url.endsWith('/api/events/evt-1/add-seats') && method === 'POST') {
          return jsonResponse({
            event: {
              ...existingEvents[0],
              totalSeats: 125,
              availableSeats: 105,
            },
          });
        }
        if (url.endsWith('/api/events/evt-1') && method === 'DELETE') {
          return jsonResponse(
            { message: 'Cannot delete event with existing bookings' },
            409
          );
        }
        if (url.endsWith('/api/events/evt-2') && method === 'DELETE') {
          return jsonResponse({ message: 'Event deleted successfully' });
        }
        return jsonResponse({ message: 'Unexpected request' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    const evt1Title = await screen.findByText('Midnight Echoes Live');
    const row1 = (evt1Title.closest('tr') ??
      evt1Title.closest('article')) as HTMLElement;

    await user.click(
      within(row1).getByRole('button', { name: /add seats/i })
    );
    await user.type(screen.getByLabelText(/seats to add/i), '25');
    await user.click(screen.getByRole('button', { name: /confirm add/i }));

    expect(await within(row1).findByText(/105\s*\/\s*125/)).toBeInTheDocument();

    const addCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/api/events/evt-1/add-seats')
    );
    expect(addCall).toBeDefined();
    expect(JSON.parse(String(addCall![1]?.body))).toEqual({ seats: 25 });

    // Attempt delete on event with bookings -> 409 error, stays in list
    await user.click(within(row1).getByRole('button', { name: /^delete$/i }));
    await user.click(
      screen.getByRole('button', { name: /confirm delete/i })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot delete event with existing bookings/i
    );
    expect(screen.getByText('Midnight Echoes Live')).toBeInTheDocument();

    // Delete eligible event evt-2 -> removed from list
    const evt2Title = screen.getByText('Tech Craft Summit');
    const row2 = (evt2Title.closest('tr') ??
      evt2Title.closest('article')) as HTMLElement;
    await user.click(within(row2).getByRole('button', { name: /^delete$/i }));
    await user.click(
      screen.getByRole('button', { name: /confirm delete/i })
    );

    await waitFor(() => {
      expect(screen.queryByText('Tech Craft Summit')).not.toBeInTheDocument();
    });
  });

  it('redirects non-admin users away from the admin dashboard', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: normalUser });
      }
      if (url.endsWith('/api/events')) {
        return jsonResponse({ events: existingEvents });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        name: /discover concerts, conferences, sports, and theatre near you/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /admin event management/i })
    ).not.toBeInTheDocument();
  });

  it('sends null for cleared optional description and imageUrl when updating an event', async () => {
    const user = userEvent.setup();
    const editableEvent = {
      ...existingEvents[0],
      description: 'Live tour.',
      imageUrl: 'https://example.com/poster.jpg',
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ user: adminUser });
        }
        if (url.endsWith('/api/events') && method === 'GET') {
          return jsonResponse({ events: [editableEvent] });
        }
        if (url.endsWith('/api/events/evt-1') && method === 'PUT') {
          return jsonResponse({
            event: {
              ...editableEvent,
              description: null,
              imageUrl: null,
            },
          });
        }
        return jsonResponse({ message: 'Unexpected request' }, 404);
      });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    const row = (await screen.findByText('Midnight Echoes Live')).closest(
      'tr'
    ) as HTMLElement;
    await user.click(within(row).getByRole('button', { name: /^edit$/i }));

    await user.clear(screen.getByLabelText(/description/i));
    await user.clear(screen.getByLabelText(/image url/i));
    await user.click(screen.getByRole('button', { name: /update event/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/updated/i);
    });

    const putCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith('/api/events/evt-1') && init?.method === 'PUT'
    );
    expect(putCall).toBeDefined();
    const payload = JSON.parse(String(putCall![1]?.body));
    expect(payload.description).toBeNull();
    expect(payload.imageUrl).toBeNull();
  });
});
