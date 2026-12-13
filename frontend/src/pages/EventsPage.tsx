import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api/client';
import type { Booking, EventCategory, EventFilters, EventItem } from '../api/types';
import { BookTicketsModal } from '../components/BookTicketsModal';
import { EventCard } from '../components/EventCard';
import { Notice, type NoticeKind } from '../components/Notice';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../context/auth-context';
import { categoryMeta } from '../utils/format';

const emptyFilters: EventFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
  availableOnly: '',
  sort: '',
};

const categories = Object.keys(categoryMeta) as EventCategory[];

export function EventsPage() {
  const { token, logout } = useAuth();
  const [filters, setFilters] = useState<EventFilters>(emptyFilters);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: NoticeKind; text: string } | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  // Only the newest search may write its result, so fast typing cannot show an old list.
  const latestRequest = useRef(0);

  const load = useCallback(
    async (activeFilters: EventFilters) => {
      if (!token) {
        return;
      }

      const requestId = latestRequest.current + 1;
      latestRequest.current = requestId;
      const isCurrent = () => requestId === latestRequest.current;

      setLoading(true);
      setError(null);

      try {
        const response = await api.listEvents(token, { ...activeFilters });
        if (isCurrent()) {
          setEvents(response.events);
        }
      } catch (caught) {
        if (!isCurrent()) {
          return;
        }
        if (caught instanceof ApiError && caught.status === 401) {
          logout();
          return;
        }
        setError(caught instanceof ApiError ? caught.message : 'Could not load events');
      } finally {
        if (isCurrent()) {
          setLoading(false);
        }
      }
    },
    [token, logout],
  );

  // Debounced so typing in a filter does not fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      void load(filters);
    }, 300);

    return () => clearTimeout(timer);
  }, [filters, load]);

  const update = (key: keyof EventFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(emptyFilters);
  };

  const onBooked = (booking: Booking, seatsAvailable: number) => {
    setEvents((current) =>
      current.map((event) =>
        event.id === booking.eventId ? { ...event, seatsAvailable } : event,
      ),
    );
    setNotice({
      kind: 'success',
      text: `Booked ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} for ${booking.event.name}. Find them under My bookings.`,
    });
    setSelectedEvent(null);
  };

  const activeFilterCount = Object.values(filters).filter((value) => value.trim() !== '').length;
  const filtersActive = activeFilterCount > 0;

  return (
    <div className="space-y-8">
      <section className="animate-rise">
        <p className="text-xs font-semibold tracking-[0.2em] text-brand-300 uppercase">
          What is on
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-3xl font-bold sm:text-4xl">Find your next event</h1>
          <div className="flex items-center gap-3">
            <p className="text-sm text-slate-400">
              {loading
                ? events.length === 0
                  ? 'Loading…'
                  : 'Updating…'
                : `${events.length} upcoming event${events.length === 1 ? '' : 's'}`}
            </p>
            <button
              type="button"
              onClick={() => setFiltersOpen((current) => !current)}
              aria-expanded={filtersOpen}
              aria-controls="event-filters"
              className="btn-ghost px-3 py-2 text-xs sm:hidden"
            >
              {filtersOpen
                ? 'Hide filters'
                : `Filters${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
            </button>
          </div>
        </div>
      </section>

      {notice && (
        <Notice kind={notice.kind} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <section
        id="event-filters"
        className={`card p-4 sm:block sm:p-5 ${filtersOpen ? 'block' : 'hidden'}`}
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => update('category', '')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filters.category === ''
                ? 'bg-brand-500 text-white'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            All
          </button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => update('category', category)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                filters.category === category
                  ? 'bg-brand-500 text-white'
                  : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="field-label" htmlFor="filterName">
              Name
            </label>
            <input
              id="filterName"
              className="field-input"
              value={filters.name}
              onChange={(changeEvent) => update('name', changeEvent.target.value)}
              placeholder="Neon Nights"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="filterVenue">
              Venue
            </label>
            <input
              id="filterVenue"
              className="field-input"
              value={filters.venue}
              onChange={(changeEvent) => update('venue', changeEvent.target.value)}
              placeholder="Grand Arena"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="filterFrom">
              From date
            </label>
            <input
              id="filterFrom"
              type="date"
              className="field-input"
              value={filters.from}
              onChange={(changeEvent) => update('from', changeEvent.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="filterTo">
              To date
            </label>
            <input
              id="filterTo"
              type="date"
              className="field-input"
              value={filters.to}
              onChange={(changeEvent) => update('to', changeEvent.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="filterMinPrice">
              Min price
            </label>
            <input
              id="filterMinPrice"
              type="number"
              min={0}
              className="field-input"
              value={filters.minPrice}
              onChange={(changeEvent) => update('minPrice', changeEvent.target.value)}
              placeholder="0"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="filterMaxPrice">
              Max price
            </label>
            <input
              id="filterMaxPrice"
              type="number"
              min={0}
              className="field-input"
              value={filters.maxPrice}
              onChange={(changeEvent) => update('maxPrice', changeEvent.target.value)}
              placeholder="5000"
            />
          </div>

        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-white/10 pt-5">
          <div className="w-full sm:w-52">
            <label className="field-label" htmlFor="filterSort">
              Sort by
            </label>
            <select
              id="filterSort"
              className="field-input"
              value={filters.sort}
              onChange={(changeEvent) => update('sort', changeEvent.target.value)}
            >
              <option value="">Soonest first</option>
              <option value="price">Lowest price</option>
              <option value="seats">Most seats left</option>
            </select>
          </div>

          <button
            type="button"
            aria-pressed={filters.availableOnly === 'true'}
            onClick={() =>
              update('availableOnly', filters.availableOnly === 'true' ? '' : 'true')
            }
            className={`btn-ghost h-[46px] ${
              filters.availableOnly === 'true'
                ? 'border-brand-400/60 bg-brand-500/20 text-white'
                : ''
            }`}
          >
            {filters.availableOnly === 'true' ? '✓ ' : ''}Available only
          </button>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!filtersActive}
            className="btn-ghost ml-auto h-[46px]"
          >
            Clear filters
          </button>
        </div>
      </section>

      {error && <Notice kind="error">{error}</Notice>}

      {loading && events.length === 0 ? (
        <Spinner label="Loading events…" />
      ) : events.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <p className="font-display text-xl font-semibold text-white">No events match those filters</p>
          <p className="mt-2 text-sm text-slate-400">
            Try a different category, or clear the filters to see everything that is on.
          </p>
          <button type="button" onClick={resetFilters} className="btn-ghost mt-6">
            Clear filters
          </button>
        </div>
      ) : (
        <div
          aria-busy={loading}
          className={`grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${
            loading ? 'opacity-50' : 'opacity-100'
          }`}
        >
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookTicketsModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={onBooked}
        />
      )}
    </div>
  );
}
