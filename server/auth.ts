import crypto from 'node:crypto';
import type { SessionUser } from '../src/types/hospital.ts';

const SCRYPT_KEYLEN = 64;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

interface StoredSession {
  user: SessionUser;
  expiresAt: number;
}

const activeSessions = new Map<string, StoredSession>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(user: SessionUser): string {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  activeSessions.set(tokenHash, {
    user,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return rawToken;
}

export function getSession(rawToken: string | undefined): SessionUser | null {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = hashSessionToken(rawToken);
  const entry = activeSessions.get(tokenHash);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    activeSessions.delete(tokenHash);
    return null;
  }
  return entry.user;
}

export function revokeSession(rawToken: string | undefined): void {
  if (!rawToken) return;
  activeSessions.delete(hashSessionToken(rawToken));
}

export function generateId(prefix: string): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${rand}`;
}

export function generateAppointmentId(dateStr: string): string {
  const cleanDate = dateStr.replace(/-/g, '').slice(0, 8) || '20261218';
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `NRM-${cleanDate}-${rand}`;
}
