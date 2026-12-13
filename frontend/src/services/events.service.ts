import { apiRequest } from './api';
import { EventCategory, EventItem } from '../types/api';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  startDate?: string;
  endDate?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
}

interface EventsResponse {
  events: EventItem[];
}

interface EventResponse {
  event: EventItem;
}

export async function fetchUpcomingEvents(): Promise<EventItem[]> {
  const data = await apiRequest<EventsResponse>('/api/events');
  return data.events;
}

export async function fetchEventById(id: string): Promise<EventItem> {
  const data = await apiRequest<EventResponse>(`/api/events/${id}`);
  return data.event;
}

export async function searchEvents(
  filters: EventSearchFilters
): Promise<EventItem[]> {
  const params = new URLSearchParams();
  if (filters.name?.trim()) params.set('name', filters.name.trim());
  if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.startDate) params.set('startDate', filters.startDate);
  if (filters.endDate) params.set('endDate', filters.endDate);
  if (filters.minPricePaise !== undefined) {
    params.set('minPricePaise', String(filters.minPricePaise));
  }
  if (filters.maxPricePaise !== undefined) {
    params.set('maxPricePaise', String(filters.maxPricePaise));
  }

  const query = params.toString();
  const path = query ? `/api/events/search?${query}` : '/api/events';
  const data = await apiRequest<EventsResponse>(path);
  return data.events;
}

export interface EventMutationInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  description?: string | null;
  imageUrl?: string | null;
  dateTime: string;
  ticketPricePaise: number;
  totalSeats: number;
}

export async function createEventRequest(
  input: EventMutationInput
): Promise<EventItem> {
  const data = await apiRequest<EventResponse>('/api/events', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.event;
}

export async function updateEventRequest(
  id: string,
  input: EventMutationInput
): Promise<EventItem> {
  const data = await apiRequest<EventResponse>(`/api/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return data.event;
}

export async function addEventSeatsRequest(
  id: string,
  seats: number
): Promise<EventItem> {
  const data = await apiRequest<EventResponse>(`/api/events/${id}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
  return data.event;
}

export async function deleteEventRequest(id: string): Promise<void> {
  await apiRequest<{ message: string }>(`/api/events/${id}`, {
    method: 'DELETE',
  });
}
