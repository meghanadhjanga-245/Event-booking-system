import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import type { EventCategory, EventInput, EventItem } from '../api/types';
import { Notice } from './Notice';
import { toDateTimeInputValue } from '../utils/format';

const CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre', 'workshop'];

function defaultStart(): string {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(19, 0, 0, 0);
  return toDateTimeInputValue(date.toISOString());
}

interface Props {
  initial?: EventItem | null;
  onSubmit: (input: EventInput) => Promise<void>;
  onCancel?: () => void;
}

export function EventForm({ initial, onSubmit, onCancel }: Props) {
  const [eventCode, setEventCode] = useState(initial?.eventCode ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const [category, setCategory] = useState<EventCategory>(initial?.category ?? 'concert');
  const [startsAt, setStartsAt] = useState(
    initial ? toDateTimeInputValue(initial.startsAt) : defaultStart(),
  );
  const [ticketPrice, setTicketPrice] = useState(
    initial ? String(initial.ticketPrice) : '500',
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initial ? String(initial.seatsAvailable) : '100',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        eventCode,
        name,
        venue,
        category,
        startsAt: new Date(startsAt).toISOString(),
        ticketPrice: Number(ticketPrice),
        seatsAvailable: Number(seatsAvailable),
      });
      if (!initial) {
        setEventCode('');
        setName('');
        setVenue('');
        setSeatsAvailable('100');
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice kind="error">{error}</Notice>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="eventCode">
            Event code
          </label>
          <input
            id="eventCode"
            className="field-input font-mono uppercase"
            value={eventCode}
            onChange={(changeEvent) => setEventCode(changeEvent.target.value.toUpperCase())}
            placeholder="EVT-101"
            required
            minLength={3}
            maxLength={20}
            pattern={'([A-Za-z0-9]|-)+'}
            title="Letters, numbers and dashes only"
          />
        </div>

        <div>
          <label className="field-label" htmlFor="category">
            Category
          </label>
          <select
            id="category"
            className="field-input"
            value={category}
            onChange={(changeEvent) => setCategory(changeEvent.target.value as EventCategory)}
          >
            {CATEGORIES.map((option) => (
              <option key={option} value={option} className="bg-ink-900 capitalize">
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="name">
          Event name
        </label>
        <input
          id="name"
          className="field-input"
          value={name}
          onChange={(changeEvent) => setName(changeEvent.target.value)}
          placeholder="Neon Nights Live"
          required
        />
      </div>

      <div>
        <label className="field-label" htmlFor="venue">
          Venue
        </label>
        <input
          id="venue"
          className="field-input"
          value={venue}
          onChange={(changeEvent) => setVenue(changeEvent.target.value)}
          placeholder="Grand Arena, Bengaluru"
          required
        />
      </div>

      <div>
        <label className="field-label" htmlFor="startsAt">
          Starts at
        </label>
        <input
          id="startsAt"
          type="datetime-local"
          className="field-input"
          value={startsAt}
          onChange={(changeEvent) => setStartsAt(changeEvent.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="ticketPrice">
            Ticket price (₹)
          </label>
          <input
            id="ticketPrice"
            type="number"
            min={0}
            step="0.01"
            className="field-input"
            value={ticketPrice}
            onChange={(changeEvent) => setTicketPrice(changeEvent.target.value)}
            required
          />
        </div>

        <div>
          <label className="field-label" htmlFor="seatsAvailable">
            Seats available
          </label>
          <input
            id="seatsAvailable"
            type="number"
            min={0}
            step={1}
            className="field-input"
            value={seatsAvailable}
            onChange={(changeEvent) => setSeatsAvailable(changeEvent.target.value)}
            required
          />
        </div>
      </div>

      <div className="flex gap-3 pt-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-ghost flex-1">
            Cancel
          </button>
        )}
        <button type="submit" disabled={submitting} className="btn-primary flex-1">
          {submitting ? 'Saving…' : initial ? 'Update event' : 'Create event'}
        </button>
      </div>
    </form>
  );
}
