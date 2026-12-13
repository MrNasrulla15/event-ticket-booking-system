import { FormEvent, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { EventCard } from '../components/EventCard';
import { ApiError } from '../services/api';
import {
  EventSearchFilters,
  fetchUpcomingEvents,
  searchEvents,
} from '../services/events.service';
import { EventCategory, EventItem } from '../types/api';

const HERO_IMAGE_URL =
  'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1600&q=80';

const CATEGORIES: Array<{ label: string; value: EventCategory | '' }> = [
  { label: 'All Events', value: '' },
  { label: 'Concerts', value: 'concert' },
  { label: 'Conferences', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
];

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [nameQuery, setNameQuery] = useState('');
  const [venueQuery, setVenueQuery] = useState('');
  const [dateQuery, setDateQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | ''>('');

  async function loadAllEvents() {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchUpcomingEvents();
      setEvents(data);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Unable to load upcoming events.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadAllEvents();
  }, []);

  async function runSearch(filters: EventSearchFilters) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await searchEvents(filters);
      setEvents(data);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Unable to search events.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  function buildFilters(overrideCategory?: EventCategory | ''): EventSearchFilters {
    const chosenCategory =
      overrideCategory !== undefined ? overrideCategory : categoryFilter;
    const filters: EventSearchFilters = {
      name: nameQuery,
      venue: venueQuery,
      category: chosenCategory,
    };

    if (dateQuery) {
      const [year, month, day] = dateQuery.split('-').map(Number);
      const start = new Date(year, month - 1, day, 0, 0, 0, 0);
      if (!Number.isNaN(start.getTime())) {
        filters.startDate = start.toISOString();
      }
    }

    return filters;
  }

  async function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    await runSearch(buildFilters());
  }

  async function handleCategorySelect(category: EventCategory | '') {
    setCategoryFilter(category);
    await runSearch(buildFilters(category));
  }

  async function handleReset() {
    setNameQuery('');
    setVenueQuery('');
    setDateQuery('');
    setCategoryFilter('');
    await loadAllEvents();
  }

  return (
    <div>
      {/* Restrained Hero Section */}
      <section className="relative bg-navy-900 text-white">
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={HERO_IMAGE_URL}
            alt="Live concert audience"
            className="h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-navy-950/65" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-16">
          <p className="text-xs font-semibold uppercase tracking-widest text-coral-500">
            Live Experiences Across India
          </p>
          <h1 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
            Discover concerts, conferences, sports, and theatre near you
          </h1>
          <p className="mt-3 max-w-xl text-sm text-slate-200 sm:text-base">
            Transparent INR pricing, real-time seat availability, and instant
            reservation confirmation.
          </p>
        </div>
      </section>

      {/* Floating Search Panel */}
      <section className="relative z-10 mx-auto -mt-12 max-w-6xl px-4 sm:px-6">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-floating sm:grid-cols-2 lg:grid-cols-5"
        >
          <div>
            <label
              htmlFor="search-name"
              className="mb-1 block text-xs font-semibold text-navy-800"
            >
              Search events
            </label>
            <input
              id="search-name"
              type="text"
              value={nameQuery}
              onChange={(e) => setNameQuery(e.target.value)}
              placeholder="Event name..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="search-venue"
              className="mb-1 block text-xs font-semibold text-navy-800"
            >
              Location or venue
            </label>
            <input
              id="search-venue"
              type="text"
              value={venueQuery}
              onChange={(e) => setVenueQuery(e.target.value)}
              placeholder="City or stadium..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="search-date"
              className="mb-1 block text-xs font-semibold text-navy-800"
            >
              From date
            </label>
            <input
              id="search-date"
              type="date"
              value={dateQuery}
              onChange={(e) => setDateQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-navy-900"
            />
          </div>

          <div>
            <label
              htmlFor="search-category"
              className="mb-1 block text-xs font-semibold text-navy-800"
            >
              Category
            </label>
            <select
              id="search-category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as EventCategory | '')
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.label} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-coral-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-coral-600"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Search Events</span>
            </button>
          </div>
        </form>
      </section>

      {/* Category Pills & Results Grid */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Event categories">
            {CATEGORIES.map((cat) => {
              const active = categoryFilter === cat.value;
              return (
                <button
                  key={cat.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void handleCategorySelect(cat.value)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-navy-900 text-white'
                      : 'border border-slate-200 bg-white text-navy-700 hover:border-navy-600'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {(nameQuery || venueQuery || dateQuery || categoryFilter) && (
            <button
              type="button"
              onClick={() => void handleReset()}
              className="text-sm font-semibold text-coral-600 hover:text-coral-700"
            >
              Clear filters
            </button>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-coral-100 bg-coral-50 px-4 py-3 text-sm font-medium text-coral-700"
          >
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <p className="py-12 text-center text-sm font-medium text-navy-600">
            Loading upcoming events...
          </p>
        ) : !errorMessage && events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-card">
            <p className="text-base font-semibold text-navy-900">
              No upcoming events match your search
            </p>
            <p className="mt-1 text-sm text-navy-600">
              Try adjusting your venue, category, or date filters.
            </p>
          </div>
        ) : events.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : null}
      </main>
    </div>
  );
}
