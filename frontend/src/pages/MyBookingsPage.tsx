import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { Booking } from '../api/types';
import { Notice, type NoticeKind } from '../components/Notice';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../context/auth-context';
import {
  bookingToCalendar,
  bookingsToCsv,
  categoryMeta,
  downloadFile,
  formatDateTime,
  formatPrice,
  hasStarted,
} from '../utils/format';

const statusStyles: Record<Booking['status'], string> = {
  confirmed: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
  cancelled: 'border-slate-500/30 bg-slate-500/10 text-slate-400',
};

export function MyBookingsPage() {
  const { token, logout } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: NoticeKind; text: string } | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.myBookings(token);
      setBookings(response.bookings);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        logout();
        return;
      }
      setError(caught instanceof ApiError ? caught.message : 'Could not load your bookings');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void load();
  }, [load]);

  const cancel = async (booking: Booking) => {
    if (!token) {
      return;
    }

    const confirmed = window.confirm(
      `Cancel your booking for ${booking.event.name}? The ${booking.tickets} seat(s) go back on sale.`,
    );
    if (!confirmed) {
      return;
    }

    setCancellingId(booking.id);
    setError(null);

    try {
      const result = await api.cancelBooking(token, booking.id);
      setBookings((current) =>
        current.map((item) => (item.id === result.booking.id ? result.booking : item)),
      );
      setNotice({
        kind: 'success',
        text: `Booking for ${booking.event.name} is cancelled. ${result.seatsAvailable} seats are available again.`,
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not cancel the booking');
    } finally {
      setCancellingId(null);
    }
  };

  const activeCount = bookings.filter((booking) => booking.status === 'confirmed').length;

  const downloadCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    downloadFile(`eventify-bookings-${today}.csv`, bookingsToCsv(bookings), 'text/csv');
  };

  const addToCalendar = (booking: Booking) => {
    downloadFile(
      `eventify-${booking.event.eventCode}.ics`,
      bookingToCalendar(booking),
      'text/calendar',
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-300 uppercase">
            Your tickets
          </p>
          <h1 className="mt-2 text-3xl font-bold">My bookings</h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-slate-400">
            {activeCount} active booking{activeCount === 1 ? '' : 's'}
          </p>
          {bookings.length > 0 && (
            <button type="button" onClick={downloadCsv} className="btn-ghost px-3 py-2 text-xs">
              Download CSV
            </button>
          )}
        </div>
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

      {loading ? (
        <Spinner label="Loading your bookings…" />
      ) : bookings.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <p className="font-display text-xl font-semibold text-white">No bookings yet</p>
          <p className="mt-2 text-sm text-slate-400">
            Pick an event and book your first tickets. They will show up here.
          </p>
          <Link to="/" className="btn-primary mt-6">
            Browse events
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings.map((booking) => {
            const started = hasStarted(booking.event.startsAt);
            const canCancel = booking.status === 'confirmed' && !started;

            return (
              <li
                key={booking.id}
                className="card animate-rise flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div
                  aria-hidden="true"
                  className={`hidden h-16 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br font-display text-2xl sm:grid ${categoryMeta[booking.event.category].gradient}`}
                >
                  {categoryMeta[booking.event.category].glyph}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-semibold">{booking.event.name}</h2>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${statusStyles[booking.status]}`}
                    >
                      {booking.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    {booking.event.venue} · {formatDateTime(booking.event.startsAt)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Booked {formatDateTime(booking.bookedAt)} · code {booking.event.eventCode}
                  </p>
                </div>

                <div className="flex flex-col gap-3 border-t border-white/5 pt-4 sm:w-48 sm:shrink-0 sm:items-end sm:gap-2 sm:border-0 sm:pt-0">
                  <div className="flex items-baseline justify-between gap-3 sm:block sm:text-right">
                    <p className="text-sm whitespace-nowrap text-slate-400">
                      {booking.tickets} × {formatPrice(booking.event.ticketPrice)}
                    </p>
                    <p className="font-display text-lg font-bold whitespace-nowrap text-white">
                      {formatPrice(booking.totalPrice)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                    {booking.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => addToCalendar(booking)}
                        className="text-xs font-semibold whitespace-nowrap text-brand-300 transition hover:text-brand-200"
                      >
                        Add to calendar
                      </button>
                    )}

                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => cancel(booking)}
                        disabled={cancellingId === booking.id}
                        className="btn-danger px-3 py-2 text-xs whitespace-nowrap"
                      >
                        {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {booking.status === 'cancelled'
                          ? 'Cancelled'
                          : 'Cancellation closed'}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
