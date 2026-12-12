import { errorJson, json, readJson, str, clientIp, sha256Hex, timingSafeEqual } from "../../lib/http";
import { pushId, rdbGet, rdbPatch, rdbSet, writeAuditEntry } from "../../lib/firebase";
import { enforceRateLimit } from "../../lib/rateLimit";
import type { Env } from "../../../env";

interface GuardianConsentRecord {
  uid: string;
  accountEmail?: string;
  guardianEmail?: string;
  tokenHash?: string;
  status?: string;
  createdAt?: number;
  expiresAt?: number;
}

export async function handleGuardianConsentConfirm(request: Request, env: Env): Promise<Response> {
  const ip = clientIp(request);
  const limit = await enforceRateLimit(env, `guardian-confirm:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return errorJson(429, "rate-limited", `Too many attempts. Retry in ${limit.retryAfterSeconds} seconds.`);
  }

  const body = await readJson<{ requestId?: unknown; token?: unknown; decision?: unknown }>(request);
  const requestId = str(body?.requestId, 64);
  const token = str(body?.token, 200);
  const decision = str(body?.decision, 20);
  if (!requestId || !token || (decision !== "granted" && decision !== "refused")) {
    return errorJson(400, "invalid-request", "requestId, token and decision (granted|refused) are required.");
  }

  const record = (await rdbGet(env, `guardianConsents/${requestId}`)) as GuardianConsentRecord | null;
  if (!record?.uid || !record.tokenHash) return errorJson(404, "not-found", "Consent request not found.");
  if (record.status !== "pending") return errorJson(409, "already-decided", "This consent request was already answered.");
  if (record.expiresAt && Date.now() > record.expiresAt) {
    return errorJson(410, "expired", "This consent request has expired. Ask the account holder to send a new request.");
  }
  if (!(await timingSafeEqual(await sha256Hex(token), record.tokenHash))) {
    return errorJson(403, "invalid-token", "The confirmation token is not valid for this request.");
  }

  const now = Date.now();
  await rdbPatch(env, `guardianConsents/${requestId}`, { status: decision, decidedAt: now });

  if (decision === "granted") {
    const profile = (await rdbGet(env, `users/${record.uid}`)) as { accountStatus?: string } | null;
    if (profile?.accountStatus !== "pending-guardian-consent") {
      return errorJson(409, "not-pending", "The account is not waiting for guardian consent.");
    }
    await rdbPatch(env, `users/${record.uid}`, { accountStatus: "active" });
    await rdbSet(env, `consents/${record.uid}/${pushId()}`, {
      category: "guardian-consent",
      status: "granted",
      policyVersion: "guardian-consent-1",
      at: now
    });
    await writeAuditEntry(env, {
      actorUid: "system:guardian-consent",
      actorEmail: record.guardianEmail ?? "",
      action: "guardian.consent-granted",
      target: record.uid,
      detail: "guardian confirmed consent via single-use token; account activated"
    });
  } else {
    await rdbSet(env, `securityEvents/${record.uid}/${pushId()}`, {
      type: "guardian-consent-refused",
      at: now,
      source: "backend"
    });
    await writeAuditEntry(env, {
      actorUid: "system:guardian-consent",
      actorEmail: record.guardianEmail ?? "",
      action: "guardian.consent-refused",
      target: record.uid,
      detail: "guardian refused consent; account remains disabled"
    });
  }

  return json({ decision, recorded: true });
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  return handleGuardianConsentConfirm(request, env);
};
