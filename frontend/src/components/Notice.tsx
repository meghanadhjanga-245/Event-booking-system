import type { ReactNode } from 'react';

export type NoticeKind = 'success' | 'error' | 'info';

const styles: Record<NoticeKind, string> = {
  success: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200',
  error: 'border-rose-400/30 bg-rose-500/10 text-rose-200',
  info: 'border-brand-400/30 bg-brand-500/10 text-brand-300',
};

const icons: Record<NoticeKind, string> = {
  success: '✓',
  error: '!',
  info: 'i',
};

export function Notice({
  kind = 'info',
  children,
  onClose,
}: {
  kind?: NoticeKind;
  children: ReactNode;
  onClose?: () => void;
}) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${styles[kind]}`}
    >
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-[11px] font-bold">
        {icons[kind]}
      </span>
      <p className="flex-1 leading-relaxed">{children}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="rounded-md px-1 text-current/70 transition hover:text-current"
        >
          ×
        </button>
      )}
    </div>
  );
}
