import type { Booking, EventCategory } from '../api/types';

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

/** Saves text as a file in the browser, without a server round trip. */
export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One row per booking, with the paid total, so a user can keep their own record. */
export function bookingsToCsv(bookings: Booking[]): string {
  const header = [
    'Event',
    'Code',
    'Venue',
    'Starts at',
    'Tickets',
    'Price per ticket (INR)',
    'Total (INR)',
    'Status',
    'Booked at',
    'Cancelled at',
  ];

  const rows = bookings.map((booking) => [
    booking.event.name,
    booking.event.eventCode,
    booking.event.venue,
    booking.event.startsAt,
    booking.tickets,
    booking.event.ticketPrice,
    booking.totalPrice,
    booking.status,
    booking.bookedAt,
    booking.cancelledAt ?? '',
  ]);

  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

function icsText(value: string): string {
  return value.replace(/[\\;,]/g, (match) => `\\${match}`).replace(/\r?\n/g, '\\n');
}

function icsDate(iso: string): string {
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** A calendar event two hours long, so the booking can go into any calendar app. */
export function bookingToCalendar(booking: Booking): string {
  const start = booking.event.startsAt;
  const end = new Date(new Date(start).getTime() + 2 * 3_600_000).toISOString();

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eventify//Ticket booking//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@eventify`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(booking.event.name)}`,
    `LOCATION:${icsText(booking.event.venue)}`,
    `DESCRIPTION:${icsText(`${booking.tickets} ticket(s) for ${booking.event.name}. Total ${formatPrice(booking.totalPrice)}. Booking ${booking.id}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

/** The value an `<input type="datetime-local">` expects. */
export function toDateTimeInputValue(iso: string): string {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
