import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin } from 'lucide-react';
import { EventItem } from '../types/api';
import { formatEventDateTime, formatINRFromPaise } from '../utils/format';

const FALLBACK_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80';

interface EventCardProps {
  event: EventItem;
}

/**
 * Displays a single upcoming event card with INR pricing, seat status, and booking CTA.
 */
export function EventCard({ event }: EventCardProps) {
  const navigate = useNavigate();
  const isSoldOut = event.availableSeats <= 0;
  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isBookingDisabled = isSoldOut || hasStarted;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition-shadow hover:shadow-lg">
      <div className="relative h-48 w-full overflow-hidden bg-navy-900">
        <img
          src={event.imageUrl || FALLBACK_EVENT_IMAGE}
          alt={event.name}
          className="h-full w-full object-cover"
        />
        <span className="absolute left-3 top-3 rounded-full bg-navy-900/85 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
          {event.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-lg font-bold text-navy-900">{event.name}</h2>

        <div className="mt-3 space-y-1.5 text-sm text-navy-600">
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-coral-500" aria-hidden="true" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-coral-500" aria-hidden="true" />
            <span>{event.venue}</span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-lg font-bold text-navy-900">
              {formatINRFromPaise(event.ticketPricePaise)}
            </p>
            <p
              className={`text-xs font-semibold ${
                isSoldOut || hasStarted ? 'text-coral-600' : 'text-emerald-700'
              }`}
            >
              {hasStarted
                ? 'Event Started'
                : isSoldOut
                  ? 'Sold Out'
                  : `${event.availableSeats} seats left`}
            </p>
          </div>

          <button
            type="button"
            disabled={isBookingDisabled}
            onClick={() => navigate(`/events/${event.id}`)}
            className="rounded-lg bg-coral-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-coral-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            Book
          </button>
        </div>
      </div>
    </article>
  );
}
