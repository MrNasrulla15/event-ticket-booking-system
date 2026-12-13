import { FormEvent } from 'react';
import { EventMutationInput } from '../services/events.service';
import { EventCategory, EventItem } from '../types/api';

export interface EventFormState {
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

export const EMPTY_EVENT_FORM: EventFormState = {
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

export function eventToFormState(item: EventItem): EventFormState {
  return {
    eventCode: item.eventCode,
    name: item.name,
    venue: item.venue,
    category: item.category,
    dateTime: toDateTimeLocalValue(item.dateTime),
    priceInr: String(item.ticketPricePaise / 100),
    totalSeats: String(item.totalSeats),
    description: item.description ?? '',
    imageUrl: item.imageUrl ?? '',
  };
}

export function validateEventForm(
  form: EventFormState,
  mode: 'create' | 'edit' = 'create'
): { payload: EventMutationInput; error?: never } | { payload?: never; error: string } {
  const eventCode = form.eventCode.trim().toUpperCase();
  const name = form.name.trim();
  const venue = form.venue.trim();
  const parsedDate = new Date(form.dateTime);
  const priceInrNumber = Number(form.priceInr);
  const totalSeatsNumber = Number(form.totalSeats);

  if (!eventCode || !name || !venue) {
    return { error: 'Event code, name, and venue are required.' };
  }
  if (!form.dateTime || Number.isNaN(parsedDate.getTime())) {
    return { error: 'Please provide a valid event date and time.' };
  }
  if (
    form.priceInr.trim() === '' ||
    Number.isNaN(priceInrNumber) ||
    priceInrNumber < 0
  ) {
    return { error: 'Ticket price (INR) must be 0 or greater.' };
  }
  if (!Number.isInteger(totalSeatsNumber) || totalSeatsNumber < 1) {
    return { error: 'Total seats must be a whole number of at least 1.' };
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

  const trimmedDescription = form.description.trim();
  if (trimmedDescription) {
    payload.description = trimmedDescription;
  } else if (mode === 'edit') {
    payload.description = null;
  }

  const trimmedImageUrl = form.imageUrl.trim();
  if (trimmedImageUrl) {
    payload.imageUrl = trimmedImageUrl;
  } else if (mode === 'edit') {
    payload.imageUrl = null;
  }

  return { payload };
}

interface AdminEventFormProps {
  mode: 'create' | 'edit';
  form: EventFormState;
  isSaving: boolean;
  onChange: (updater: (prev: EventFormState) => EventFormState) => void;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}

export function AdminEventForm({
  mode,
  form,
  isSaving,
  onChange,
  onSubmit,
  onCancel,
}: AdminEventFormProps) {
  return (
    <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
      <h2 className="text-lg font-bold text-navy-900">
        {mode === 'edit' ? 'Edit Event' : 'Create New Event'}
      </h2>

      <form
        onSubmit={onSubmit}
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
              onChange((prev) => ({ ...prev, eventCode: e.target.value }))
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
              onChange((prev) => ({ ...prev, name: e.target.value }))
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
              onChange((prev) => ({ ...prev, venue: e.target.value }))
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
              onChange((prev) => ({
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
              onChange((prev) => ({ ...prev, dateTime: e.target.value }))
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
              onChange((prev) => ({ ...prev, priceInr: e.target.value }))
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
              onChange((prev) => ({ ...prev, totalSeats: e.target.value }))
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
              onChange((prev) => ({ ...prev, imageUrl: e.target.value }))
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
              onChange((prev) => ({ ...prev, description: e.target.value }))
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
              : mode === 'edit'
                ? 'Update Event'
                : 'Create Event'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
