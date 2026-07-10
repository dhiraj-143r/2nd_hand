/**
 * Token persistence. Raw tokens are never stored — only their SHA-256 hashes.
 * A DB leak therefore yields nothing replayable.
 *
 * Refresh tokens rotate on every use. Presenting a token that verifies
 * cryptographically but is revoked/absent in the DB is treated as theft:
 * the entire family (all of the user's refresh tokens) is revoked.
 */
import { createHash, randomInt, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { REFRESH_TOKEN_TTL_SECONDS } from "@/lib/auth/jwt";

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

// ---------- Refresh tokens ----------

export async function persistRefreshToken(
  userId: string,
  rawToken: string
): Promise<void> {
  await db.refreshToken.create({
    data: {
      userId,
      tokenHash: sha256Hex(rawToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });
}

export type RotationResult =
  | { ok: true; userId: string }
  | { ok: false; reason: "not_found" | "expired" | "reuse_detected" };

/**
 * Validate + revoke the presented refresh token in one step.
 * The caller is responsible for issuing and persisting the replacement.
 *
 * - unknown hash            → not_found (do nothing further; token is forged
 *                             or from before a DB wipe)
 * - revoked row             → reuse_detected: revoke every live token the
 *                             owner has (family revocation) and alert
 * - expired row             → expired
 */
export async function rotateRefreshToken(rawToken: string): Promise<RotationResult> {
  const tokenHash = sha256Hex(rawToken);
  const row = await db.refreshToken.findUnique({ where: { tokenHash } });

  if (!row) return { ok: false, reason: "not_found" };

  if (row.revokedAt) {
    // Token replay after rotation — assume the family is compromised.
    await revokeAllRefreshTokens(row.userId);
    console.warn(
      `[auth] refresh token reuse detected for user ${row.userId} — all sessions revoked`
    );
    return { ok: false, reason: "reuse_detected" };
  }

  if (row.expiresAt <= new Date()) {
    return { ok: false, reason: "expired" };
  }

  // Atomic guard: only revoke if still un-revoked (two concurrent refreshes
  // race here; the loser gets count=0 and is treated as reuse-adjacent).
  const { count } = await db.refreshToken.updateMany({
    where: { id: row.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) {
    await revokeAllRefreshTokens(row.userId);
    return { ok: false, reason: "reuse_detected" };
  }

  return { ok: true, userId: row.userId };
}

/** Revoke a single refresh token (logout). No error if it doesn't exist. */
export async function revokeRefreshToken(rawToken: string): Promise<void> {
  await db.refreshToken.updateMany({
    where: { tokenHash: sha256Hex(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Revoke every live refresh token for a user (password change, reuse detection, admin ban). */
export async function revokeAllRefreshTokens(userId: string): Promise<void> {
  await db.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

// ---------- Email verification OTPs ----------

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;

/**
 * The stored hash binds the code to its owner (sha256("userId:code")):
 * a leaked row can't be matched across users, and a precomputed table of the
 * 10^6 bare codes is useless. Online guessing is what actually matters for a
 * 6-digit space, and that is capped by the per-token attempt counter plus
 * the per-IP rate limit on the endpoint.
 */
function otpHash(userId: string, code: string): Buffer {
  return createHash("sha256").update(`${userId}:${code}`).digest();
}

/**
 * Create a single-use 6-digit OTP via crypto.randomInt (never Math.random).
 * Older codes for the user are deleted so exactly one code is live at a time
 * (delete, not soft-invalidate: a re-issued identical code must not collide
 * with the unique tokenHash of a dead row).
 */
export async function createVerificationOtp(userId: string): Promise<string> {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await db.$transaction([
    db.verificationToken.deleteMany({ where: { userId } }),
    db.verificationToken.create({
      data: {
        userId,
        tokenHash: otpHash(userId, code).toString("hex"),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    }),
  ]);
  return code;
}

export type OtpVerifyResult =
  | { ok: true }
  | {
      ok: false;
      reason: "no_active_code" | "expired" | "too_many_attempts" | "wrong_code";
      attemptsRemaining: number;
    };

/**
 * Verify + consume an OTP for a user. Constant-time hash comparison.
 * Every wrong guess burns an attempt; the 5th wrong guess invalidates the
 * code entirely — the attacker gets 5 tries against 10^6 codes, then must
 * trigger a resend, which is itself rate limited.
 */
export async function verifyAndConsumeOtp(
  userId: string,
  code: string
): Promise<OtpVerifyResult> {
  const token = await db.verificationToken.findFirst({
    where: { userId, usedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!token) return { ok: false, reason: "no_active_code", attemptsRemaining: 0 };
  if (token.expiresAt <= new Date()) {
    return { ok: false, reason: "expired", attemptsRemaining: 0 };
  }
  if (token.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, reason: "too_many_attempts", attemptsRemaining: 0 };
  }

  const expected = Buffer.from(token.tokenHash, "hex");
  const actual = otpHash(userId, code);
  const match =
    expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!match) {
    // Atomic guarded increment — concurrent guesses can't exceed the cap.
    const { count } = await db.verificationToken.updateMany({
      where: { id: token.id, usedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    const attemptsUsed = count === 1 ? token.attempts + 1 : OTP_MAX_ATTEMPTS;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - attemptsUsed);
    if (remaining === 0) {
      // Burn the token so even the correct code is rejected from now on.
      await db.verificationToken.updateMany({
        where: { id: token.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      return { ok: false, reason: "too_many_attempts", attemptsRemaining: 0 };
    }
    return { ok: false, reason: "wrong_code", attemptsRemaining: remaining };
  }

  // Correct code: consume atomically (single-use, race-safe).
  const { count } = await db.verificationToken.updateMany({
    where: { id: token.id, usedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { usedAt: new Date() },
  });
  if (count !== 1) {
    return { ok: false, reason: "no_active_code", attemptsRemaining: 0 };
  }
  return { ok: true };
}
