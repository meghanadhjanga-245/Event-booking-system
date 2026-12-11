import type { Db } from '../../db/database.js';
import type { UserRole } from '../../types/auth.js';
import type { UserRow, UserWithPassword } from './user.types.js';
import { toUserWithPassword } from './user.types.js';

export class UserRepository {
  constructor(private readonly db: Db) {}

  findByEmail(email: string): UserWithPassword | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as unknown as UserRow | undefined;
    return row ? toUserWithPassword(row) : null;
  }

  findById(id: string): UserWithPassword | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as unknown as UserRow | undefined;
    return row ? toUserWithPassword(row) : null;
  }

  insert(user: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    createdAt: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt);
  }
}
