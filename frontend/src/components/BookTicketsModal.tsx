import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api/client';
import type { Booking, EventItem } from '../api/types';
import { useAuth } from '../context/auth-context';
import { formatDateTime, formatPrice } from '../utils/format';
import { Notice } from './Notice';

interface Props {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking, seatsAvailable: number) => void;
}

export function BookTicketsModal({ event, onClose, onBooked }: Props) {
  const { token } = useAuth();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const maxTickets = Math.min(event.seatsAvailable, 10);

  // Move the focus into the dialog, keep Tab inside it, and give the focus back on close.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    confirmRef.current?.focus();

    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') {
        onClose();
        return;
      }

      if (keyEvent.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])')];
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (keyEvent.shiftKey && document.activeElement === first) {
        keyEvent.preventDefault();
        last.focus();
      } else if (!keyEvent.shiftKey && document.activeElement === last) {
        keyEvent.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previous?.focus();
    };
  }, [onClose]);

  const changeTickets = (delta: number) => {
    setTickets((current) => Math.min(maxTickets, Math.max(1, current + delta)));
  };

  const confirm = async () => {
    if (!token) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await api.book(token, event.id, tickets);
      onBooked(result.booking, result.seatsAvailable);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not book the tickets');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-title"
        className="animate-pop relative w-full max-w-md rounded-2xl border border-white/10 bg-ink-900 p-6 shadow-2xl"
      >
        <p className="text-[11px] font-semibold tracking-widest text-brand-300 uppercase">
          Book tickets
        </p>
        <h2 id="book-title" className="mt-1 text-2xl font-semibold">
          {event.name}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {event.venue} · {formatDateTime(event.startsAt)}
        </p>

        <div className="mt-6 rounded-xl border border-white/10 bg-ink-950/60 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Number of tickets</p>
              <p className="text-xs text-slate-500">
                Up to {maxTickets} per booking · {event.seatsAvailable} available
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => changeTickets(-1)}
                disabled={tickets <= 1}
                aria-label="Remove one ticket"
                className="btn-ghost h-9 w-9 p-0 text-base"
              >
                −
              </button>
              <span
                aria-live="polite"
                className="w-9 text-center font-display text-xl font-bold text-white"
              >
                {tickets}
              </span>
              <button
                type="button"
                onClick={() => changeTickets(1)}
                disabled={tickets >= maxTickets}
                aria-label="Add one ticket"
                className="btn-ghost h-9 w-9 p-0 text-base"
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-sm">
            <span className="text-slate-400">
              {tickets} × {formatPrice(event.ticketPrice)}
            </span>
            <span className="font-display text-xl font-bold text-white">
              {formatPrice(event.ticketPrice * tickets)}
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-4">
            <Notice kind="error">{error}</Notice>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button type="button" onClick={onClose} className="btn-ghost flex-1">
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={confirm}
            disabled={submitting}
            className="btn-primary flex-1"
          >
            {submitting ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
