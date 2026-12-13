import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { EventInput, EventItem } from '../api/types';
import { EventForm } from '../components/EventForm';
import { Notice, type NoticeKind } from '../components/Notice';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../context/auth-context';
import { formatDateTime, formatPrice } from '../utils/format';

export function AdminPage() {
  const { user, token, logout } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [seatDraft, setSeatDraft] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: NoticeKind; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    try {
      const response = await api.listEvents(token);
      setEvents(response.events);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        logout();
        return;
      }
      setError(caught instanceof ApiError ? caught.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void load();
    }
  }, [load, user?.role]);

  if (user?.role !== 'admin') {
    return (
      <div className="card px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Admins only</h1>
        <p className="mt-2 text-sm text-slate-400">
          This area manages events. Log in with the admin account to open it.
        </p>
        <Link to="/" className="btn-ghost mt-6">
          Back to events
        </Link>
      </div>
    );
  }

  const handleError = (caught: unknown, fallback: string) => {
    setError(caught instanceof ApiError ? caught.message : fallback);
  };

  const createEvent = async (input: EventInput) => {
    if (!token) {
      return;
    }
    await api.createEvent(token, input);
    setNotice({ kind: 'success', text: `${input.name} was added to the catalogue.` });
    await load();
  };

  const updateEvent = async (input: EventInput) => {
    if (!token || !editing) {
      return;
    }
    await api.updateEvent(token, editing.id, input);
    setNotice({ kind: 'success', text: `${input.name} was updated.` });
    setEditing(null);
    await load();
  };

  const deleteEvent = async (event: EventItem) => {
    if (!token) {
      return;
    }
    const confirmed = window.confirm(`Delete ${event.name}? This cannot be undone.`);
    if (!confirmed) {
      return;
    }

    setBusyId(event.id);
    setError(null);
    try {
      await api.deleteEvent(token, event.id);
      setNotice({ kind: 'success', text: `${event.name} was deleted.` });
      if (editing?.id === event.id) {
        setEditing(null);
      }
      await load();
    } catch (caught) {
      handleError(caught, 'Could not delete the event');
    } finally {
      setBusyId(null);
    }
  };

  const addSeats = async (event: EventItem) => {
    if (!token) {
      return;
    }

    const seats = Number(seatDraft[event.id] ?? '');
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Enter a whole number of seats, at least 1.');
      return;
    }

    setBusyId(event.id);
    setError(null);
    try {
      const response = await api.addSeats(token, event.id, seats);
      setSeatDraft((current) => ({ ...current, [event.id]: '' }));
      setNotice({
        kind: 'success',
        text: `${seats} seat(s) added to ${event.name}. ${response.event.seatsAvailable} seats are now available.`,
      });
      await load();
    } catch (caught) {
      handleError(caught, 'Could not add seats');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold tracking-[0.2em] text-brand-300 uppercase">
          Admin console
        </p>
        <h1 className="mt-2 text-3xl font-bold">Manage events</h1>
        <p className="mt-1 text-sm text-slate-400">
          Create events, change their details, add seats or remove them from the catalogue.
        </p>
      </header>

      {notice && (
        <Notice kind={notice.kind} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}
      {error && (
        <Notice kind="error" onClose={() => setError(null)}>
          {error}
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[380px_1fr] lg:items-start">
        <section className="card p-5 lg:sticky lg:top-24">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">{editing ? 'Edit event' : 'Create event'}</h2>
              <p className="mt-1 text-xs text-slate-400">
                {editing ? `Updating ${editing.eventCode}` : 'New events appear for every user.'}
              </p>
            </div>
            {editing && (
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="btn-ghost px-2.5 py-1.5 text-xs"
              >
                New
              </button>
            )}
          </div>

          <EventForm
            key={editing?.id ?? 'new-event'}
            initial={editing}
            onSubmit={editing ? updateEvent : createEvent}
            onCancel={editing ? () => setEditing(null) : undefined}
          />
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Upcoming events</h2>
            <span className="text-xs text-slate-500">{events.length} total</span>
          </div>

          {loading ? (
            <Spinner label="Loading events…" />
          ) : events.length === 0 ? (
            <div className="card px-6 py-12 text-center text-sm text-slate-400">
              No upcoming events yet. Use the form to add the first one.
            </div>
          ) : (
            <ul className="space-y-3">
              {events.map((event) => (
                <li key={event.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-semibold text-white">{event.name}</h3>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                          {event.eventCode}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {event.venue} · {formatDateTime(event.startsAt)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatPrice(event.ticketPrice)} · {event.seatsAvailable} seats available ·{' '}
                        <span className="capitalize">{event.category}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(event)}
                        className="btn-ghost px-3 py-1.5 text-xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEvent(event)}
                        disabled={busyId === event.id}
                        className="btn-danger px-3 py-1.5 text-xs"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
                    <label className="text-xs text-slate-500" htmlFor={`seats-${event.id}`}>
                      Add seats
                    </label>
                    <input
                      id={`seats-${event.id}`}
                      type="number"
                      min={1}
                      step={1}
                      value={seatDraft[event.id] ?? ''}
                      onChange={(changeEvent) =>
                        setSeatDraft((current) => ({
                          ...current,
                          [event.id]: changeEvent.target.value,
                        }))
                      }
                      placeholder="50"
                      className="field-input w-24 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addSeats(event)}
                      disabled={busyId === event.id}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      {busyId === event.id ? 'Working…' : 'Add'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
