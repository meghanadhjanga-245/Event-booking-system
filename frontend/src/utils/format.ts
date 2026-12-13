import type { EventCategory } from '../api/types';

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatPrice(value: number): string {
  return priceFormatter.format(value);
}

export function hasStarted(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

export function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

export const categoryMeta: Record<EventCategory, { label: string; glyph: string; gradient: string }> =
  {
    concert: {
      label: 'Concert',
      glyph: '♪',
      gradient: 'from-fuchsia-500/30 via-purple-500/20 to-indigo-500/10',
    },
    conference: {
      label: 'Conference',
      glyph: '◎',
      gradient: 'from-sky-500/30 via-cyan-500/20 to-blue-500/10',
    },
    sports: {
      label: 'Sports',
      glyph: '◆',
      gradient: 'from-emerald-500/30 via-teal-500/20 to-green-500/10',
    },
    theatre: {
      label: 'Theatre',
      glyph: '✦',
      gradient: 'from-amber-500/30 via-orange-500/20 to-rose-500/10',
    },
    workshop: {
      label: 'Workshop',
      glyph: '⟡',
      gradient: 'from-violet-500/30 via-indigo-500/20 to-slate-500/10',
    },
  };

/** The value an `<input type="datetime-local">` expects. */
export function toDateTimeInputValue(iso: string): string {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
