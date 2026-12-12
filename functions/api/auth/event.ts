import { errorJson, json, readJson, str, clientIp, userAgent, sha256Hex } from "../lib/http";
import { pushId, requireUser, rdbGet, rdbSet, type VerifiedToken } from "../lib/firebase";
import { clearOwnFailures, isLocked } from "../lib/lockout";
import { enforceRateLimit } from "../lib/rateLimit";
import { describeDevice } from "../lib/firebase";
import type { Env } from "../../env";

const ALLOWED_TYPES = new Set([
  "signup",
  "login",
  "logout",
  "password-reset-request",
  "password-change",
  "email-verification",
  "session-revoked"
]);

const UNVERIFIED_ALLOWED = new Set(["signup", "email-verification", "password-reset-request"]);

export async function handleAuthEvent(
  request: Request,
  env: Env,
  identity: VerifiedToken
): Promise<Response> {
  const ip = clientIp(request);
  const limit = await enforceRateLimit(env, `auth-event:${identity.uid}:${ip}`, 60, 5 * 60 * 1000);
  if (!limit.allowed) {
    return errorJson(429, "rate-limited", `Too many requests. Retry in ${limit.retryAfterSeconds} seconds.`);
  }

  const body = await readJson<{ type?: unknown; sessionId?: unknown; detail?: unknown }>(request);
  const type = str(body?.type, 40);
  if (!type || !ALLOWED_TYPES.has(type)) return errorJson(400, "invalid-request", "Unknown event type.");

  if (!identity.emailVerified && !UNVERIFIED_ALLOWED.has(type)) {
    return errorJson(403, "email-not-verified", "Verify your email address before using account features.");
  }

  const profile = (await rdbGet(env, `users/${identity.uid}`)) as { accountStatus?: string } | null;
  if (profile?.accountStatus === "suspended") {
    return errorJson(403, "account-suspended", "This account is suspended.");
  }
  if (profile?.accountStatus === "pending-guardian-consent") {
    return errorJson(403, "pending-guardian-consent", "This account is waiting for guardian consent and cannot be used yet.");
  }

  if (type === "login" && identity.email) {
    const ipHash = await sha256Hex(ip);
    const locked = await isLocked(env, identity.email, ipHash);
    if (locked) {
      const eventId = pushId();
      await rdbSet(env, `securityEvents/${identity.uid}/${eventId}`, {
        type: "login-blocked-lockout",
        at: Date.now(),
        source: "backend",
        ip,
        userAgent: userAgent(request)
      });
      return errorJson(403, "account-locked", "This account is temporarily locked after repeated failed sign-in attempts.");
    }
  }

  const ua = userAgent(request);
  const eventId = pushId();
  await rdbSet(env, `securityEvents/${identity.uid}/${eventId}`, {
    type,
    at: Date.now(),
    source: "client-unverified",
    ip,
    userAgent: ua,
    ...(typeof body?.detail === "string" ? { detail: body.detail.slice(0, 300) } : {})
  });

  const sessionId = str(body?.sessionId, 64);
  if (sessionId && (type === "login" || type === "signup")) {
    const now = Date.now();
    await rdbSet(env, `sessions/${identity.uid}/${sessionId}`, {
      sessionId,
      device: describeDevice(ua),
      ip,
      createdAt: now,
      lastSeen: now
    });
  }

  if (type === "login" && identity.email) {
    const ipHash = await sha256Hex(ip);
    await clearOwnFailures(env, identity.email, ipHash);
  }

  return json({ ok: true });
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");
  return handleAuthEvent(request, env, identity);
};
