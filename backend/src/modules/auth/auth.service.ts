import { randomUUID } from 'node:crypto';
import { AppError } from '../../errors/AppError.js';
import { getConfig } from '../../config.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { signToken, verifyToken } from '../../utils/jwt.js';
import { toPublicUser, type PublicUser } from './user.types.js';
import type { UserRepository } from './user.repository.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export class AuthService {
  constructor(private readonly users: UserRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = input.email.toLowerCase();

    if (await this.users.findByEmail(email)) {
      throw AppError.conflict('An account with this email is already registered');
    }

    const user = {
      id: randomUUID(),
      name: input.name.trim(),
      email,
      passwordHash: await hashPassword(input.password),
      role: 'user' as const,
      createdAt: new Date().toISOString(),
    };

    await this.users.insert(user);

    return { token: this.issueToken(user.id, user.role), user: toPublicUser(user) };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email.toLowerCase());

    // Same message for an unknown email and a wrong password, so accounts cannot be probed.
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw AppError.unauthorized('Invalid email or password');
    }

    return { token: this.issueToken(user.id, user.role), user: toPublicUser(user) };
  }

  /**
   * The user for a token, or null. The session probe uses this so a stale token
   * gives a normal 200 answer instead of a failed request.
   */
  async findUserByToken(token: string): Promise<PublicUser | null> {
    try {
      const payload = verifyToken(token, getConfig().jwtSecret);
      const user = await this.users.findById(payload.sub);
      return user ? toPublicUser(user) : null;
    } catch {
      return null;
    }
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw AppError.unauthorized('Authentication token is invalid or has expired');
    }
    return toPublicUser(user);
  }

  private issueToken(userId: string, role: 'user' | 'admin'): string {
    const config = getConfig();
    return signToken({ sub: userId, role }, config.jwtSecret, config.jwtExpiresIn);
  }
}
