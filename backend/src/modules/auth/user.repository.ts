import type { Db } from '../../db/database.js';
import type { UserRole } from '../../types/auth.js';
import type { UserRow, UserWithPassword } from './user.types.js';
import { toUserWithPassword } from './user.types.js';

export class UserRepository {
  constructor(private readonly db: Db) {}

  async findByEmail(email: string): Promise<UserWithPassword | null> {
    const row = await this.db.get<UserRow>('SELECT * FROM users WHERE email = ? COLLATE NOCASE', [
      email,
    ]);
    return row ? toUserWithPassword(row) : null;
  }

  async findById(id: string): Promise<UserWithPassword | null> {
    const row = await this.db.get<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
    return row ? toUserWithPassword(row) : null;
  }

  async insert(user: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    createdAt: string;
  }): Promise<void> {
    await this.db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt],
    );
  }
}
