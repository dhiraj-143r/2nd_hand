import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;

/**
 * Hash a plaintext password with bcrypt (12 rounds).
 * bcrypt truncates input at 72 bytes — enforce max length at the validation layer.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** Constant-time-ish verify (bcrypt.compare handles this internally). */
export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

/**
 * A real bcrypt hash of a random throwaway string, computed once per process.
 * Used to equalize timing on login when the email doesn't exist (prevents
 * user enumeration via response-time differences).
 */
let dummyHashPromise: Promise<string> | null = null;
export function getDummyPasswordHash(): Promise<string> {
  dummyHashPromise ??= bcrypt.hash(crypto.randomUUID(), BCRYPT_ROUNDS);
  return dummyHashPromise;
}
