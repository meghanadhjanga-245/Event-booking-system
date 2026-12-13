import type {
  AuthResponse,
  Booking,
  BookingResponse,
  EventInput,
  EventItem,
  User,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'eventify.token';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const tokenStore = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  set(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  },
  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
  },
};

/** Zod rejects with "Validation failed" plus a list of field issues; show the first ones. */
function describeIssues(details: unknown): string | null {
  if (!Array.isArray(details)) {
    return null;
  }

  const messages = details
    .map((issue: unknown) =>
      issue && typeof issue === 'object' && typeof (issue as { message?: unknown }).message === 'string'
        ? (issue as { message: string }).message
        : null,
    )
    .filter((message): message is string => Boolean(message));

  return messages.length === 0 ? null : messages.slice(0, 3).join(' · ');
}

/** Reads the expiry time from a JWT, so an old token is dropped without a failing request. */
export function isTokenExpired(token: string): boolean {
  const payload = token.split('.')[1];
  if (!payload) {
    return true;
  }

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (payload as { error?: { message?: string; details?: unknown } } | null)?.error;
    const message = error?.message ?? `Request failed with status ${response.status}`;
    const issues = describeIssues(error?.details);

    throw new ApiError(
      response.status,
      issues && message === 'Validation failed' ? `${message}: ${issues}` : message,
      error?.details,
    );
  }

  return payload as T;
}

function toQuery(filters: Record<string, string>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value && value.trim() !== '') {
      params.set(key, value.trim());
    }
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const api = {
  register(input: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', { method: 'POST', body: input });
  },

  login(input: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', { method: 'POST', body: input });
  },

  session(token: string): Promise<{ user: User | null }> {
    return request<{ user: User | null }>('/auth/session', { token });
  },

  listEvents(token: string, filters?: Record<string, string>): Promise<{ events: EventItem[] }> {
    const query = filters ? toQuery(filters) : '';
    return request<{ events: EventItem[] }>(`/events/search${query}`, { token });
  },

  createEvent(token: string, input: EventInput): Promise<{ event: EventItem }> {
    return request<{ event: EventItem }>('/events', { method: 'POST', body: input, token });
  },

  updateEvent(token: string, id: string, input: Partial<EventInput>): Promise<{ event: EventItem }> {
    return request<{ event: EventItem }>(`/events/${id}`, { method: 'PUT', body: input, token });
  },

  deleteEvent(token: string, id: string): Promise<void> {
    return request<void>(`/events/${id}`, { method: 'DELETE', token });
  },

  addSeats(token: string, id: string, seats: number): Promise<{ event: EventItem }> {
    return request<{ event: EventItem }>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: { seats },
      token,
    });
  },

  book(token: string, eventId: string, tickets: number): Promise<BookingResponse> {
    return request<BookingResponse>(`/events/${eventId}/book`, {
      method: 'POST',
      body: { tickets },
      token,
    });
  },

  myBookings(token: string): Promise<{ bookings: Booking[] }> {
    return request<{ bookings: Booking[] }>('/bookings/me', { token });
  },

  cancelBooking(token: string, bookingId: string): Promise<BookingResponse> {
    return request<BookingResponse>(`/bookings/${bookingId}/cancel`, { method: 'POST', token });
  },
};
