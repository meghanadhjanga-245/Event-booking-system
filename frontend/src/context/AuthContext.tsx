import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, isTokenExpired, tokenStore } from '../api/client';
import type { User } from '../api/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** A stored token that has not expired yet, or null. Clears the old value. */
function readToken(): string | null {
  const stored = tokenStore.get();
  if (!stored) {
    return null;
  }
  if (isTokenExpired(stored)) {
    tokenStore.clear();
    return null;
  }
  return stored;
}

// One session check per token, even when React mounts the provider twice in dev.
let pendingUser: { token: string; promise: Promise<User | null> } | null = null;

function fetchUser(token: string): Promise<User | null> {
  if (pendingUser?.token === token) {
    return pendingUser.promise;
  }

  const promise = api.session(token).then((response) => response.user);
  pendingUser = { token, promise };

  const settle = () => {
    if (pendingUser?.token === token) {
      pendingUser = null;
    }
  };
  promise.then(settle, settle);

  return promise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readToken());
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(readToken()));

  // Restore the session from the stored token on a page reload.
  useEffect(() => {
    const stored = readToken();
    if (!stored) {
      setToken(null);
      setLoading(false);
      return;
    }

    let active = true;
    fetchUser(stored)
      .then((restored) => {
        if (!active) {
          return;
        }
        if (restored) {
          setUser(restored);
          setToken(stored);
          return;
        }
        tokenStore.clear();
        setToken(null);
        setUser(null);
      })
      .catch(() => {
        if (active) {
          tokenStore.clear();
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login({ email, password });
    tokenStore.set(result.token);
    setToken(result.token);
    setUser(result.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await api.register({ name, email, password });
    tokenStore.set(result.token);
    setToken(result.token);
    setUser(result.user);
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
