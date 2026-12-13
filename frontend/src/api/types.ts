export type Role = 'user' | 'admin';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre' | 'workshop';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookingEvent extends Pick<
  EventItem,
  'id' | 'eventCode' | 'name' | 'venue' | 'category' | 'startsAt' | 'ticketPrice'
> {}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEvent;
}

export interface BookingResponse {
  booking: Booking;
  seatsAvailable: number;
}

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
  availableOnly: string;
  sort: string;
}
