import 'dotenv/config';

export interface AppConfig {
  port: number;
  /** Loopback for local work; a host needs 0.0.0.0 to accept outside requests. */
  host: string;
  databasePath: string;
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

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: toInt(env.PORT, 4000),
    host: env.HOST?.trim() || '127.0.0.1',
    databasePath: env.DATABASE_PATH?.trim() || './data/eventify.db',
    jwtSecret: env.JWT_SECRET?.trim() || 'eventify-dev-secret-change-me',
    jwtExpiresIn: env.JWT_EXPIRES_IN?.trim() || '7d',
    admin: {
      name: env.ADMIN_NAME?.trim() || 'Eventify Admin',
      email: (env.ADMIN_EMAIL?.trim() || 'admin@eventify.dev').toLowerCase(),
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
