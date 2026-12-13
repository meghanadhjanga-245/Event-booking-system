import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Notice } from '../components/Notice';
import { useAuth } from '../context/auth-context';

type Mode = 'login' | 'register';

const highlights = [
  'Concerts, conferences, sports, theatre and workshops in one place',
  'Live seat counts that never oversell',
  'Cancel a booking and get the seats back',
];

export function LoginPage() {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-gradient-to-br from-brand-600/25 via-ink-950 to-fuchsia-600/10 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-fuchsia-500 font-display text-xl font-extrabold text-white">
            E
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-white">Eventify</span>
        </div>

        <div className="animate-rise max-w-md">
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-300 uppercase">
            Event ticket booking
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-bold">
            Your next great night out is one booking away.
          </h1>
          <p className="mt-4 text-slate-400">
            Browse what is on near you, pick your seats and keep every ticket in one place.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500/20 text-[11px] text-brand-300">
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-500">
          TDD kata · React + TypeScript · Express · SQLite
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-fuchsia-500 font-display text-lg font-extrabold text-white">
              E
            </span>
            <span className="font-display text-lg font-bold text-white">Eventify</span>
          </div>

          <h2 className="text-2xl font-semibold">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {mode === 'login'
              ? 'Log in to book tickets and see your bookings.'
              : 'Sign up in a few seconds to start booking.'}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
            {(['login', 'register'] as Mode[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => switchMode(option)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  mode === option
                    ? 'bg-brand-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {option === 'login' ? 'Log in' : 'Sign up'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {error && <Notice kind="error">{error}</Notice>}

            {mode === 'register' && (
              <div>
                <label className="field-label" htmlFor="name">
                  Full name
                </label>
                <input
                  id="name"
                  className="field-input"
                  value={name}
                  onChange={(changeEvent) => setName(changeEvent.target.value)}
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                className="field-input"
                value={email}
                onChange={(changeEvent) => setEmail(changeEvent.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label className="field-label" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="field-input pr-16"
                  value={password}
                  onChange={(changeEvent) => setPassword(changeEvent.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : '••••••••'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'register' ? 6 : undefined}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-xs font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Log in'
                  : 'Create account'}
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-400">
            <p className="font-semibold text-slate-300">Demo admin account</p>
            <p className="mt-1 font-mono text-[11px] text-brand-300">admin@eventify.dev</p>
            <p className="font-mono text-[11px] text-brand-300">Admin@12345</p>
          </div>
        </div>
      </section>
    </div>
  );
}
