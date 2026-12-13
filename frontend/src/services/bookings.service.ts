import { apiRequest } from './api';
import { BookingRecord } from '../types/api';

interface BookingResponse {
  booking: BookingRecord;
}

interface BookingsResponse {
  bookings: BookingRecord[];
}

export async function bookEventTickets(
  eventId: string,
  tickets: number
): Promise<BookingRecord> {
  const data = await apiRequest<BookingResponse>(`/api/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
  return data.booking;
}

export async function fetchMyBookings(): Promise<BookingRecord[]> {
  const data = await apiRequest<BookingsResponse>('/api/bookings/me');
  return data.bookings;
}

export async function cancelBooking(bookingId: string): Promise<BookingRecord> {
  const data = await apiRequest<BookingResponse>(
    `/api/bookings/${bookingId}/cancel`,
    { method: 'POST' }
  );
  return data.booking;
}
