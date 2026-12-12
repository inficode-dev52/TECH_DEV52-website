import { errorJson, json, readJson, str, clientIp, sha256Hex, timingSafeEqual } from "../lib/http";
import { pushId, requireUser, rdbGet, rdbSet } from "../lib/firebase";
import { emailConfigured, sendEmail } from "../lib/email";
import { enforceRateLimit } from "../lib/rateLimit";
import type { Env } from "../../env";

const CONSENT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

function consentToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function handleGuardianConsentRequest(request: Request, env: Env, origin: string): Promise<Response> {
  const identity = await requireUser(request, env, { allowPendingGuardianConsent: true });
  if (!identity || !identity.email) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");

  const ip = clientIp(request);
  const limit = await enforceRateLimit(env, `guardian-request:${identity.uid}:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return errorJson(429, "rate-limited", `Too many requests. Retry in ${limit.retryAfterSeconds} seconds.`);
  }

  const body = await readJson<{ guardianEmail?: unknown; guardianName?: unknown }>(request);
  const guardianEmail = str(body?.guardianEmail, 200)?.toLowerCase();
  const guardianName = str(body?.guardianName, 100);
  if (!guardianEmail) return errorJson(400, "invalid-request", "A guardian email address is required.");

  const profile = (await rdbGet(env, `users/${identity.uid}`)) as { accountStatus?: string; displayName?: string } | null;
  if (profile?.accountStatus !== "pending-guardian-consent") {
    return errorJson(409, "not-pending", "Guardian consent is not pending for this account.");
  }

  const requestId = pushId();
  const token = consentToken();
  const now = Date.now();
  await rdbSet(env, `guardianConsents/${requestId}`, {
    uid: identity.uid,
    accountEmail: identity.email.toLowerCase(),
    guardianEmail,
    guardianName: guardianName ?? "",
    tokenHash: await sha256Hex(token),
    status: "pending",
    createdAt: now,
    expiresAt: now + CONSENT_WINDOW_MS
  });

  await rdbSet(env, `securityEvents/${identity.uid}/${pushId()}`, {
    type: "guardian-consent-request",
    at: now,
    source: "backend",
    detail: "consent request created with a single-use confirmation token; no consent is verified until the guardian confirms"
  });

  if (!emailConfigured(env)) {
    return errorJson(
      501,
      "email-not-configured",
      "Email delivery is not configured. The consent request was recorded, but no email was sent and none is simulated. Configure RESEND_API_KEY and EMAIL_FROM, or confirm guardian consent through the privacy contact channel documented on the site."
    );
  }

  const confirmUrl = `${origin}/guardian-consent?request=${requestId}&token=${token}`;
  const result = await sendEmail(
    env,
    guardianEmail,
    "Guardian consent requested for a TECH_DEV52 account",
    `Hello${guardianName ? ` ${guardianName}` : ""},\n\nA TECH_DEV52 account registered with ${identity.email} lists you as the parent or guardian of a person under 18. The account cannot be used until you confirm whether you consent.\n\nTo give or refuse consent, open this single-use link within 14 days:\n${confirmUrl}\n\nIf you did not expect this request, or you want the account deleted instead, do nothing and contact our privacy support channel from the TECH_DEV52 Privacy Centre. We do not collect identity documents through the website.\n\n\u2014 TECH_DEV52`
  );
  if (!result.sent) return errorJson(502, result.code ?? "email-failed", result.message ?? "Email delivery failed.");
  return json({ requested: true, requestId });
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = new URL(request.url).origin;
  return handleGuardianConsentRequest(request, env, origin);
};
