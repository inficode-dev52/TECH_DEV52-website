import { errorJson, json, readJson, str, clientIp, userAgent } from "../lib/http";
import { requireUser, rdbGet, rdbSet } from "../lib/firebase";
import { resetFailures } from "../lib/lockout";
import { describeDevice } from "../lib/firebase";
import type { Env } from "../../env";

const ALLOWED_TYPES = new Set([
  "signup",
  "login",
  "failed-login",
  "logout",
  "password-reset-request",
  "password-change",
  "email-verification",
  "session-revoked"
]);

const PUSH_ID_CHARS = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";

function pushId(): string {
  const chars = new Uint8Array(20);
  crypto.getRandomValues(chars);
  let id = "";
  for (let i = 19; i >= 0; i--) id += PUSH_ID_CHARS[chars[i] & 63];
  return id;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");

  const body = await readJson<{ type?: unknown; sessionId?: unknown; detail?: unknown }>(request);
  const type = str(body?.type, 40);
  if (!type || !ALLOWED_TYPES.has(type)) return errorJson(400, "invalid-request", "Unknown event type.");

  const profile = (await rdbGet(env, `users/${identity.uid}`)) as { accountStatus?: string } | null;
  if (profile?.accountStatus === "suspended") {
    return errorJson(403, "account-suspended", "This account is suspended.");
  }

  const ip = clientIp(request);
  const ua = userAgent(request);
  const eventId = pushId();
  await rdbSet(env, `securityEvents/${identity.uid}/${eventId}`, {
    type,
    at: Date.now(),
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
    await resetFailures(env, identity.email);
  }

  return json({ ok: true });
};
