import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/auth-context';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/" className="mr-auto flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-fuchsia-500 font-display text-lg font-extrabold text-white shadow-lg shadow-brand-600/30">
            E
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">Eventify</span>
        </Link>

        <nav className="flex items-center gap-1">
          <NavLink to="/" end className={linkClass}>
            Events
          </NavLink>
          <NavLink to="/bookings" className={linkClass}>
            My bookings
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3 sm:border-l sm:border-white/10 sm:pl-4">
          {/* The name takes a whole row on a phone, so it is hidden there. */}
          <div className="hidden text-right sm:block">
            <p className="max-w-[9rem] truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="text-[11px] tracking-wide text-slate-500 uppercase">{user?.role}</p>
          </div>
          <button type="button" onClick={logout} className="btn-ghost px-3 py-2 text-xs">
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
