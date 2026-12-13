import { FormEvent, useEffect, useState } from 'react';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { ApiError } from '../services/api';
import {
  addEventSeatsRequest,
  createEventRequest,
  deleteEventRequest,
  EventMutationInput,
  fetchUpcomingEvents,
  updateEventRequest,
} from '../services/events.service';
import { EventCategory, EventItem } from '../types/api';
import { formatEventDateTime, formatINRFromPaise } from '../utils/format';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  priceInr: string;
  totalSeats: string;
  description: string;
  imageUrl: string;
}

const EMPTY_FORM: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  priceInr: '',
  totalSeats: '',
  description: '',
  imageUrl: '',
};

function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const [addingSeatsId, setAddingSeatsId] = useState<string | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMessage(null);

    fetchUpcomingEvents()
      .then((data) => {
        if (active) setEvents(data);
      })
      .catch((error) => {
        if (active) {
          setErrorMessage(
            error instanceof ApiError ? error.message : 'Unable to load events.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function openCreateForm() {
    setErrorMessage(null);
    setStatusMessage(null);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormMode('create');
  }

  function openEditForm(item: EventItem) {
    setErrorMessage(null);
    setStatusMessage(null);
    setEditingId(item.id);
    setForm({
      eventCode: item.eventCode,
      name: item.name,
      venue: item.venue,
      category: item.category,
      dateTime: toDateTimeLocalValue(item.dateTime),
      priceInr: String(item.ticketPricePaise / 100),
      totalSeats: String(item.totalSeats),
      description: item.description ?? '',
      imageUrl: item.imageUrl ?? '',
    });
    setFormMode('edit');
  }

  function buildValidatedPayload(): EventMutationInput | null {
    const eventCode = form.eventCode.trim().toUpperCase();
    const name = form.name.trim();
    const venue = form.venue.trim();
    const parsedDate = new Date(form.dateTime);
    const priceInrNumber = Number(form.priceInr);
    const totalSeatsNumber = Number(form.totalSeats);

    if (!eventCode || !name || !venue) {
      setErrorMessage('Event code, name, and venue are required.');
      return null;
    }
    if (!form.dateTime || Number.isNaN(parsedDate.getTime())) {
      setErrorMessage('Please provide a valid event date and time.');
      return null;
    }
    if (
      form.priceInr.trim() === '' ||
      Number.isNaN(priceInrNumber) ||
      priceInrNumber < 0
    ) {
      setErrorMessage('Ticket price (INR) must be 0 or greater.');
      return null;
    }
    if (!Number.isInteger(totalSeatsNumber) || totalSeatsNumber < 1) {
      setErrorMessage('Total seats must be a whole number of at least 1.');
      return null;
    }

    const payload: EventMutationInput = {
      eventCode,
      name,
      venue,
      category: form.category,
      dateTime: parsedDate.toISOString(),
      ticketPricePaise: Math.round(priceInrNumber * 100),
      totalSeats: totalSeatsNumber,
    };

    if (form.description.trim()) {
      payload.description = form.description.trim();
    }
    if (form.imageUrl.trim()) {
      payload.imageUrl = form.imageUrl.trim();
    }
    return payload;
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const payload = buildValidatedPayload();
    if (!payload) return;

    setIsSaving(true);
    try {
      if (formMode === 'edit' && editingId) {
        const updated = await updateEventRequest(editingId, payload);
        setEvents((prev) =>
          prev.map((item) => (item.id === editingId ? updated : item))
        );
        setStatusMessage(`Updated event "${updated.name}".`);
      } else {
        const created = await createEventRequest(payload);
        setEvents((prev) => [...prev, created]);
        setStatusMessage(`Created event "${created.name}".`);
      }
      setFormMode(null);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Unable to save event changes.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmAddSeats(eventId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    const parsedSeats = Number(seatsToAdd);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setErrorMessage('Seats to add must be a whole number of at least 1.');
      return;
    }

    setBusyEventId(eventId);
    try {
      const updated = await addEventSeatsRequest(eventId, parsedSeats);
      setEvents((prev) =>
        prev.map((item) => (item.id === eventId ? updated : item))
      );
      setStatusMessage(`Added ${parsedSeats} seat(s) to "${updated.name}".`);
      setAddingSeatsId(null);
      setSeatsToAdd('');
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Unable to add seats.'
      );
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleConfirmDelete(eventId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyEventId(eventId);
    try {
      await deleteEventRequest(eventId);
      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      setStatusMessage('Event deleted successfully.');
      setConfirmDeleteId(null);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Unable to delete event.'
      );
      setConfirmDeleteId(null);
    } finally {
      setBusyEventId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Admin Event Management
          </h1>
          <p className="mt-1 text-sm text-navy-600">
            Create events, update pricing or capacity, add seats, and remove eligible events.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-lg bg-coral-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-coral-600"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Event
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-coral-100 bg-coral-50 px-4 py-3 text-sm font-medium text-coral-700"
        >
          {errorMessage}
        </div>
      )}

      {formMode && (
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="text-lg font-bold text-navy-900">
            {formMode === 'edit' ? 'Edit Event' : 'Create New Event'}
          </h2>

          <form
            onSubmit={handleFormSubmit}
            noValidate
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label
                htmlFor="admin-event-code"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Event Code
              </label>
              <input
                id="admin-event-code"
                type="text"
                value={form.eventCode}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, eventCode: e.target.value }))
                }
                placeholder="CONC-101"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-event-name"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Event Name
              </label>
              <input
                id="admin-event-name"
                type="text"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-venue"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Venue
              </label>
              <input
                id="admin-venue"
                type="text"
                value={form.venue}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, venue: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-category"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Category
              </label>
              <select
                id="admin-category"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as EventCategory,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-datetime"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Date &amp; Time
              </label>
              <input
                id="admin-datetime"
                type="datetime-local"
                value={form.dateTime}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dateTime: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-price-inr"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Ticket Price (INR)
              </label>
              <input
                id="admin-price-inr"
                type="number"
                min={0}
                step="0.01"
                value={form.priceInr}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, priceInr: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-total-seats"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Total Seats
              </label>
              <input
                id="admin-total-seats"
                type="number"
                min={1}
                step={1}
                value={form.totalSeats}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, totalSeats: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-image-url"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Image URL (optional)
              </label>
              <input
                id="admin-image-url"
                type="url"
                value={form.imageUrl}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="admin-description"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-navy-700"
              >
                Description (optional)
              </label>
              <textarea
                id="admin-description"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>

            <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-lg bg-coral-500 px-4 py-2 text-sm font-semibold text-white hover:bg-coral-600 disabled:opacity-60"
              >
                {isSaving
                  ? 'Saving...'
                  : formMode === 'edit'
                    ? 'Update Event'
                    : 'Create Event'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormMode(null);
                  setEditingId(null);
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {isLoading ? (
        <p className="py-12 text-center text-sm font-medium text-navy-600">
          Loading events...
        </p>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-card">
          <p className="text-base font-semibold text-navy-900">
            No events configured yet
          </p>
          <p className="mt-1 text-sm text-navy-600">
            Create your first upcoming event using the New Event button above.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-navy-900 text-xs font-semibold uppercase tracking-wide text-slate-100">
              <tr>
                <th className="px-4 py-3.5">Event</th>
                <th className="px-4 py-3.5">Date &amp; Venue</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((item) => {
                const isAddingSeats = addingSeatsId === item.id;
                const isConfirmingDelete = confirmDeleteId === item.id;
                const isBusy = busyEventId === item.id;

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-navy-900">{item.name}</p>
                      <p className="mt-0.5 text-xs text-navy-600">
                        {item.eventCode} · {item.category}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-navy-700">
                      <p>{formatEventDateTime(item.dateTime)}</p>
                      <p className="mt-0.5 text-xs text-navy-600">{item.venue}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900">
                      {formatINRFromPaise(item.ticketPricePaise)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-navy-800">
                      {item.availableSeats} / {item.totalSeats}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {isAddingSeats ? (
                          <>
                            <input
                              type="number"
                              min={1}
                              step={1}
                              aria-label="Seats to add"
                              value={seatsToAdd}
                              onChange={(e) => setSeatsToAdd(e.target.value)}
                              className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-navy-900"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmAddSeats(item.id)}
                              className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                            >
                              Confirm Add
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingSeatsId(null);
                                setSeatsToAdd('');
                              }}
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-navy-700"
                            >
                              Cancel
                            </button>
                          </>
                        ) : isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmDelete(item.id)}
                              className="rounded-lg bg-coral-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-coral-700"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-navy-700"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:border-navy-600"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                setSeatsToAdd('');
                                setAddingSeatsId(item.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:border-navy-600"
                            >
                              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Add Seats
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingSeatsId(null);
                                setConfirmDeleteId(item.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-coral-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-coral-600 hover:bg-coral-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
