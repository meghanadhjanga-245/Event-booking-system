import 'dotenv/config';

export interface AppConfig {
  port: number;
  /** Loopback for local work; a host needs 0.0.0.0 to accept outside requests. */
  host: string;
  databasePath: string;
  /** Set on a hosted deploy: the API then keeps its data in Turso, not in a file. */
  tursoUrl?: string;
  tursoAuthToken?: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  admin: {
    name: string;
    email: string;
    password: string;
  };
}

function toInt(value: string | undefined, fallback: number): number {
  // An empty string is not a number: Number('') would silently become 0.
  if (value === undefined || value.trim() === '') {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function optional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: toInt(env.PORT, 4000),
    host: optional(env.HOST) ?? '127.0.0.1',
    databasePath: optional(env.DATABASE_PATH) ?? './data/eventify.db',
    tursoUrl: optional(env.TURSO_DATABASE_URL),
    tursoAuthToken: optional(env.TURSO_AUTH_TOKEN),
    jwtSecret: optional(env.JWT_SECRET) ?? 'eventify-dev-secret-change-me',
    jwtExpiresIn: optional(env.JWT_EXPIRES_IN) ?? '7d',
    admin: {
      name: optional(env.ADMIN_NAME) ?? 'Eventify Admin',
      email: (optional(env.ADMIN_EMAIL) ?? 'admin@eventify.dev').toLowerCase(),
      password: env.ADMIN_PASSWORD || 'Admin@12345',
    },
  };
}

let cached: AppConfig | undefined;

/** Single shared config instance, so every module reads the same values. */
export function getConfig(): AppConfig {
  cached ??= loadConfig();
  return cached;
}
