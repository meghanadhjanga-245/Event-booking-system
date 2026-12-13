import { randomUUID } from 'node:crypto';
import type { Db } from '../db/database.js';
import { UserRepository } from '../modules/auth/user.repository.js';
import { hashPassword } from '../utils/password.js';

/** Creates the first admin account when it is missing. Safe to run on every start. */
export async function ensureAdmin(
  db: Db,
  admin: { name: string; email: string; password: string },
): Promise<void> {
  const users = new UserRepository(db);
  if (await users.findByEmail(admin.email)) {
    return;
  }

  await users.insert({
    id: randomUUID(),
    name: admin.name,
    email: admin.email.toLowerCase(),
    passwordHash: await hashPassword(admin.password),
    role: 'admin',
    createdAt: new Date().toISOString(),
  });

  console.log(`Admin account ready: ${admin.email}`);
}
