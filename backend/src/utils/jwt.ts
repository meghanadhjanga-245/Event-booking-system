import jwt, { type SignOptions } from 'jsonwebtoken';
import type { UserRole } from '../types/auth.js';

export interface TokenPayload {
  sub: string;
  role: UserRole;
}

export function signToken(payload: TokenPayload, secret: string, expiresIn: string): string {
  return jwt.sign(payload, secret, { expiresIn: expiresIn as SignOptions['expiresIn'] });
}

export function verifyToken(token: string, secret: string): TokenPayload {
  const decoded = jwt.verify(token, secret);

  if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
    throw new Error('Token payload is missing the user id');
  }

  const role: UserRole = decoded.role === 'admin' ? 'admin' : 'user';
  return { sub: decoded.sub, role };
}
