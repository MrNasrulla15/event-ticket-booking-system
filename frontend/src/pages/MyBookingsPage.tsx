import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { ApiError } from '../services/api';
import { cancelBooking, fetchMyBookings } from '../services/bookings.service';
import { BookingRecord } from '../types/api';
import { formatEventDateTime, formatINRFromPaise } from '../utils/format';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const cancelLockRef = useRef(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMessage(null);

    fetchMyBookings()
      .then((data) => {
        if (active) setBookings(data);
      })
      .catch((error) => {
        if (active) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Unable to load your bookings.'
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

  async function handleConfirmCancel(bookingId: string) {
    if (cancelLockRef.current) return;
    cancelLockRef.current = true;
    setCancellingId(bookingId);
    setErrorMessage(null);
    try {
      const updated = await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId ? { ...item, status: updated.status } : item
        )
      );
      setConfirmingId(null);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Unable to cancel booking. Please try again.'
      );
    } finally {
      cancelLockRef.current = false;
      setCancellingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">My Bookings</h1>
          <p className="mt-1 text-sm text-navy-600">
            View your ticket history, original booking totals, and cancellation options.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:border-navy-600"
        >
          Browse Events
        </Link>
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
          Loading your bookings...
        </p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-card">
          <p className="text-base font-semibold text-navy-900">
            You have no bookings yet
          </p>
          <p className="mt-1 text-sm text-navy-600">
            Explore upcoming events and reserve your seats.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-coral-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-600"
          >
            Discover Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventHasStarted = booking.event
              ? new Date(booking.event.dateTime).getTime() <= Date.now()
              : false;
            const canCancel =
              booking.status === 'CONFIRMED' && !eventHasStarted;
            const isConfirming = confirmingId === booking.id;
            const isBusy = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          booking.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span className="font-mono text-xs text-navy-600">
                        Ref: {booking.id}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-bold text-navy-900">
                      <Link
                        to={`/events/${booking.eventId}`}
                        className="hover:text-coral-600"
                      >
                        {booking.event?.name ?? 'Event'}
                      </Link>
                    </h2>

                    {booking.event && (
                      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-navy-600">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-coral-500" aria-hidden="true" />
                          {formatEventDateTime(booking.event.dateTime)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-coral-500" aria-hidden="true" />
                          {booking.event.venue}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-lg font-extrabold text-navy-900">
                      {formatINRFromPaise(booking.totalPricePaise)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-navy-600 sm:justify-end">
                      <Ticket className="h-4 w-4 text-coral-500" aria-hidden="true" />
                      <span>{booking.tickets} ticket(s)</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Booked {formatEventDateTime(booking.bookingTime)}
                    </p>
                  </div>
                </div>

                {canCancel && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    {isConfirming ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-coral-50 p-3.5">
                        <p className="text-sm font-medium text-navy-900">
                          Cancel {booking.tickets} ticket(s) and release seats?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmingId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-navy-800 hover:bg-slate-50"
                          >
                            Keep Booking
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleConfirmCancel(booking.id)}
                            className="rounded-lg bg-coral-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-coral-700 disabled:opacity-60"
                          >
                            {isBusy ? 'Cancelling...' : 'Confirm Cancellation'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingId(booking.id)}
                        className="rounded-lg border border-coral-500 px-4 py-1.5 text-sm font-semibold text-coral-600 transition-colors hover:bg-coral-50"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
