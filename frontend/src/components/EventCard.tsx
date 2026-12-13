import type { EventItem } from '../api/types';
import { categoryMeta, formatDateTime, formatPrice, hasStarted } from '../utils/format';

export function EventCard({ event, onBook }: { event: EventItem; onBook: (event: EventItem) => void }) {
  const meta = categoryMeta[event.category];
  const started = hasStarted(event.startsAt);
  const soldOut = event.seatsAvailable === 0;
  const almostGone = !soldOut && event.seatsAvailable <= 10;

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:border-white/20 hover:bg-white/[0.06]">
      <div className={`relative bg-gradient-to-br ${meta.gradient} px-5 pt-5 pb-6`}>
        <div className="flex items-start justify-between">
          <span className="rounded-full border border-white/15 bg-black/25 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white/90 uppercase">
            {meta.label}
          </span>
          <span className="font-mono text-[11px] tracking-wide text-white/50">{event.eventCode}</span>
        </div>
        <div className="mt-4 flex items-end justify-between">
          <h3 className="max-w-[85%] text-xl leading-tight font-semibold">{event.name}</h3>
          <span
            aria-hidden="true"
            className="font-display text-3xl text-white/25 transition group-hover:text-white/40"
          >
            {meta.glyph}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 px-5 py-5">
        <dl className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-slate-300">
            <span aria-hidden="true" className="text-slate-500">
              ⌖
            </span>
            <dt className="sr-only">Venue</dt>
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span aria-hidden="true" className="text-slate-500">
              ◷
            </span>
            <dt className="sr-only">Date and time</dt>
            <dd>{formatDateTime(event.startsAt)}</dd>
          </div>
        </dl>

        <div className="mt-auto space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span
              className={
                soldOut
                  ? 'font-semibold text-rose-300'
                  : almostGone
                    ? 'font-semibold text-amber-300'
                    : 'text-slate-400'
              }
            >
              {soldOut ? 'Sold out' : `${event.seatsAvailable} seats left`}
            </span>
            <span className="font-display text-lg font-bold text-white">
              {formatPrice(event.ticketPrice)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onBook(event)}
            disabled={soldOut || started}
            className="btn-primary w-full"
          >
            {started ? 'Event has started' : soldOut ? 'Sold out' : 'Book tickets'}
          </button>
        </div>
      </div>
    </article>
  );
}
