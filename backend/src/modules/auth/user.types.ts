import type { UserRole } from '../../types/auth.js';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface UserWithPassword extends UserRecord {
  passwordHash: string;
}

export function toUserRecord(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function toUserWithPassword(row: UserRow): UserWithPassword {
  return { ...toUserRecord(row), passwordHash: row.password_hash };
}

/** Public shape of a user returned by the API. The password hash never leaves the server. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
