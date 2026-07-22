/**
 * Firebase Cloud Messaging (FCM) — server-side push notification delivery.
 *
 * Uses the FCM HTTP v1 REST API directly with fetch() — no firebase-admin SDK
 * needed. Auth is handled via Google OAuth2 JWT (using the `jose` library
 * already in the project).
 *
 * Requires FIREBASE_SERVICE_ACCOUNT env var (JSON string of the service
 * account key) and FIREBASE_PROJECT_ID env var.
 *
 * Cost: $0 — FCM is completely free with no message limits.
 */
import { SignJWT, importPKCS8 } from "jose";

import { db } from "@/lib/db";

// --------------- Google OAuth2 Access Token ---------------

interface ServiceAccount {
  project_id: string;
  private_key: string;
  client_email: string;
}

let _cachedToken: { token: string; expiresAt: number } | null = null;

function getServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    console.warn(
      "[push] FIREBASE_SERVICE_ACCOUNT not set — push notifications disabled"
    );
    return null;
  }
  try {
    return JSON.parse(raw) as ServiceAccount;
  } catch {
    console.error("[push] Failed to parse FIREBASE_SERVICE_ACCOUNT");
    return null;
  }
}

/**
 * Generate a Google OAuth2 access token from the service account JWT.
 * Tokens are cached for 50 minutes (they last 60).
 */
async function getAccessToken(): Promise<string | null> {
  // Return cached token if still valid (with 10 min buffer)
  if (_cachedToken && Date.now() < _cachedToken.expiresAt) {
    return _cachedToken.token;
  }

  const sa = getServiceAccount();
  if (!sa) return null;

  try {
    const now = Math.floor(Date.now() / 1000);
    const privateKey = await importPKCS8(sa.private_key, "RS256");

    const jwt = await new SignJWT({
      iss: sa.client_email,
      sub: sa.client_email,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
    })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .sign(privateKey);

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });

    if (!res.ok) {
      console.error("[push] OAuth token exchange failed:", await res.text());
      return null;
    }

    const data = (await res.json()) as { access_token: string; expires_in: number };
    // Cache with 10 min buffer
    _cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in - 600) * 1000,
    };

    return data.access_token;
  } catch (err) {
    console.error("[push] Failed to get access token:", err);
    return null;
  }
}

// --------------- Public API ---------------

export interface PushPayload {
  title: string;
  body: string;
  /** Optional data payload — used for deep-linking on the client. */
  data?: Record<string, string>;
}

/**
 * Send a push notification to a single user (all their registered devices).
 * Returns the number of successful deliveries.
 */
export async function sendPushToUser(
  userId: string,
  payload: PushPayload
): Promise<number> {
  const tokens = await db.pushToken.findMany({
    where: { userId },
    select: { id: true, token: true },
  });

  if (tokens.length === 0) return 0;
  return sendToTokens(tokens, payload);
}

/**
 * Send a push notification to multiple users (batch).
 * Returns the total number of successful deliveries across all users.
 */
export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload
): Promise<number> {
  if (userIds.length === 0) return 0;

  const tokens = await db.pushToken.findMany({
    where: { userId: { in: userIds } },
    select: { id: true, token: true },
  });

  if (tokens.length === 0) return 0;
  return sendToTokens(tokens, payload);
}

// --------------- Internals ---------------

async function sendToTokens(
  tokens: { id: string; token: string }[],
  payload: PushPayload
): Promise<number> {
  const accessToken = await getAccessToken();
  if (!accessToken) return 0;

  const sa = getServiceAccount();
  if (!sa) return 0;

  const projectId = sa.project_id;
  const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;

  let successCount = 0;
  const staleTokenIds: string[] = [];

  // FCM v1 API sends one message at a time — use concurrency for speed
  const BATCH_SIZE = 50; // concurrent requests

  for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
    const batch = tokens.slice(i, i + BATCH_SIZE);

    const results = await Promise.allSettled(
      batch.map(async (t) => {
        const message = {
          message: {
            token: t.token,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: payload.data ?? {},
            android: {
              priority: "HIGH",
              notification: {
                channel_id: "farzii_default",
                icon: "ic_launcher",
                color: "#22c55e",
                sound: "default",
              },
            },
          },
        };

        const res = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(message),
        });

        if (res.ok) {
          return { success: true, tokenId: t.id };
        }

        const error = await res.json().catch(() => ({}));
        const errorCode =
          (error as any)?.error?.details?.[0]?.errorCode ??
          (error as any)?.error?.status;

        // Token is permanently invalid — mark for cleanup
        if (
          errorCode === "UNREGISTERED" ||
          errorCode === "INVALID_ARGUMENT" ||
          res.status === 404
        ) {
          staleTokenIds.push(t.id);
        }

        return { success: false, tokenId: t.id, error: errorCode };
      })
    );

    for (const r of results) {
      if (r.status === "fulfilled" && r.value.success) {
        successCount++;
      }
    }
  }

  // Clean up stale tokens in the background
  if (staleTokenIds.length > 0) {
    db.pushToken
      .deleteMany({ where: { id: { in: staleTokenIds } } })
      .then((r) =>
        console.info(`[push] Cleaned up ${r.count} stale FCM tokens`)
      )
      .catch((err) =>
        console.error("[push] Failed to clean stale tokens:", err)
      );
  }

  return successCount;
}
