import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, MapPin, Ticket } from 'lucide-react';
import { ApiError } from '../services/api';
import { bookEventTickets } from '../services/bookings.service';
import { fetchEventById } from '../services/events.service';
import { BookingRecord, EventItem } from '../types/api';
import { formatEventDateTime, formatINRFromPaise } from '../utils/format';

const FALLBACK_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [ticketInput, setTicketInput] = useState('1');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<BookingRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const bookingLockRef = useRef(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setIsLoading(true);
    setLoadError(null);

    fetchEventById(id)
      .then((data) => {
        if (active) setEvent(data);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error instanceof ApiError
              ? error.message
              : 'Unable to load event details.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (isLoading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <p className="text-sm font-medium text-navy-600">Loading event details...</p>
      </main>
    );
  }

  if (loadError || !event) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div
          role="alert"
          className="rounded-xl border border-coral-100 bg-coral-50 px-4 py-3 text-sm font-medium text-coral-700"
        >
          {loadError ?? 'Event not found.'}
        </div>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:text-coral-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to upcoming events
        </Link>
      </main>
    );
  }

  const isSoldOut = event.availableSeats <= 0;
  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isBookingDisabled = isSoldOut || hasStarted;

  const parsedTickets = Number(ticketInput);
  const validQuantity =
    ticketInput.trim() !== '' &&
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1
      ? parsedTickets
      : 0;
  const totalPaise = event.ticketPricePaise * validQuantity;

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (!event || bookingLockRef.current || confirmedBooking) return;
    setBookingError(null);

    if (validQuantity < 1) {
      setBookingError('Please enter a whole number of at least 1 ticket.');
      return;
    }

    bookingLockRef.current = true;
    setIsSubmitting(true);
    try {
      const booking = await bookEventTickets(event.id, validQuantity);
      setConfirmedBooking(booking);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              availableSeats: Math.max(0, prev.availableSeats - booking.tickets),
            }
          : prev
      );
      setTicketInput('1');
    } catch (error) {
      setBookingError(
        error instanceof ApiError
          ? error.message
          : 'Unable to complete booking. Please try again.'
      );
    } finally {
      bookingLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700 hover:text-coral-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to events
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card lg:col-span-2">
          <div className="relative h-64 w-full bg-navy-900 sm:h-80">
            <img
              src={event.imageUrl || FALLBACK_EVENT_IMAGE}
              alt={event.name}
              className="h-full w-full object-cover"
            />
            <span className="absolute left-4 top-4 rounded-full bg-navy-900/85 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
              {event.category}
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-coral-600">
              {event.eventCode}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-navy-900 sm:text-3xl">
              {event.name}
            </h1>

            <div className="mt-4 space-y-2 text-sm text-navy-700">
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-coral-500" aria-hidden="true" />
                <span>{formatEventDateTime(event.dateTime)}</span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-coral-500" aria-hidden="true" />
                <span>{event.venue}</span>
              </p>
              <p className="flex items-center gap-2">
                <Ticket className="h-4 w-4 text-coral-500" aria-hidden="true" />
                <span>
                  {hasStarted
                    ? 'Event Started'
                    : isSoldOut
                      ? 'Sold Out'
                      : `${event.availableSeats} seats available`}
                </span>
              </p>
            </div>

            {event.description && (
              <div className="mt-6 border-t border-slate-100 pt-6">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-navy-800">
                  About this event
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">
                  {event.description}
                </p>
              </div>
            )}
          </div>
        </section>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="text-lg font-bold text-navy-900">Reserve Tickets</h2>
          <p className="mt-1 text-sm text-navy-600">
            {formatINRFromPaise(event.ticketPricePaise)} per ticket
          </p>

          {bookingError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-coral-100 bg-coral-50 px-3.5 py-2.5 text-sm font-medium text-coral-700"
            >
              {bookingError}
            </div>
          )}

          {confirmedBooking ? (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
            >
              <p className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Booking confirmed!
              </p>
              <p className="mt-1 text-xs">
                Reference: <span className="font-mono font-semibold">{confirmedBooking.id}</span>
              </p>
              <p className="mt-1 text-xs">
                {confirmedBooking.tickets} ticket(s) ·{' '}
                {formatINRFromPaise(confirmedBooking.totalPricePaise)}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link
                  to="/bookings"
                  className="inline-flex items-center justify-center rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  View My Bookings
                </Link>
                {!isBookingDisabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedBooking(null);
                      setBookingError(null);
                    }}
                    className="inline-flex items-center justify-center rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    Book More Tickets
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleBook} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="ticket-quantity"
                  className="mb-1.5 block text-sm font-medium text-navy-800"
                >
                  Number of tickets
                </label>
                <input
                  id="ticket-quantity"
                  type="number"
                  min={1}
                  max={Math.max(1, event.availableSeats)}
                  step={1}
                  disabled={isBookingDisabled}
                  value={ticketInput}
                  onChange={(e) => setTicketInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-navy-900 disabled:bg-slate-100"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                <span className="text-sm font-medium text-navy-700">Total (INR)</span>
                <span className="text-lg font-extrabold text-navy-900">
                  {formatINRFromPaise(totalPaise)}
                </span>
              </div>

              <button
                type="submit"
                disabled={isBookingDisabled || isSubmitting}
                className="w-full rounded-lg bg-coral-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-coral-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                {isSoldOut
                  ? 'Sold Out'
                  : hasStarted
                    ? 'Event Started'
                    : isSubmitting
                      ? 'Confirming...'
                      : 'Confirm Booking'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
