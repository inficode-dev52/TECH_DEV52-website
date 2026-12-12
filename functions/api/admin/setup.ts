import { errorJson, json, readJson, str, timingSafeEqual, clientIp } from "../lib/http";
import {
  lookupAccountByEmail,
  rdbDelete,
  rdbGetWithEtag,
  rdbSetIfMatch,
  updateAccount,
  writeAuditEntry
} from "../lib/firebase";
import { enforceRateLimit } from "../lib/rateLimit";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.SETUP_SECRET) {
    return errorJson(501, "setup-not-configured", "SETUP_SECRET is not configured in Cloudflare. Owner provisioning is disabled until it is set.");
  }

  const ip = clientIp(request);
  const ipLimit = await enforceRateLimit(env, `setup:${ip}`, 5, 60 * 60 * 1000);
  if (!ipLimit.allowed) {
    return errorJson(429, "rate-limited", `Too many attempts. Retry in ${ipLimit.retryAfterSeconds} seconds.`);
  }

  const body = await readJson<{ setupSecret?: unknown; email?: unknown }>(request);
  const setupSecret = str(body?.setupSecret, 200);
  const email = str(body?.email, 200)?.toLowerCase();
  if (!setupSecret || !email) return errorJson(400, "invalid-request", "setupSecret and email are required.");

  const emailLimit = await enforceRateLimit(env, `setup-email:${email}`, 5, 60 * 60 * 1000);
  if (!emailLimit.allowed) {
    return errorJson(429, "rate-limited", `Too many attempts for this account. Retry in ${emailLimit.retryAfterSeconds} seconds.`);
  }

  if (!(await timingSafeEqual(setupSecret, env.SETUP_SECRET))) {
    await writeAuditEntry(env, {
      actorUid: "system:setup",
      actorEmail: "system@setup",
      action: "owner.provision-denied",
      detail: "invalid setup secret"
    });
    return errorJson(403, "invalid-secret", "The setup secret is incorrect.");
  }

  const account = await lookupAccountByEmail(env, email);
  if (!account) {
    return errorJson(404, "account-not-found", "No Firebase account exists for this email. Sign up first, then provision.");
  }
  if (!account.emailVerified) {
    return errorJson(403, "email-not-verified", "The target account must have a verified email address before owner provisioning.");
  }

  const existing = (await rdbGetWithEtag(env, "setupState/owner")) as { value: unknown; etag: string | null };
  if (existing.value) {
    return errorJson(409, "already-provisioned", "An owner account has already been provisioned. Owner provisioning is one-time; use /api/admin/role with an owner account to manage further roles.");
  }

  const claimWrite = await rdbSetIfMatch(env, "setupState/owner", { uid: account.localId, email, at: Date.now() }, existing.etag);
  if (claimWrite.conflict) {
    return errorJson(409, "already-provisioned", "An owner account has already been provisioned. Owner provisioning is one-time; use /api/admin/role with an owner account to manage further roles.");
  }
  if (!claimWrite.written) {
    return errorJson(502, "setup-state-write-failed", "Could not record the one-time provisioning state.");
  }

  const ok = await updateAccount(env, {
    localId: account.localId,
    customAttributes: { admin: true, role: "owner" }
  });
  if (!ok) {
    await rdbDelete(env, "setupState/owner");
    return errorJson(502, "claims-failed", "The claim update was rejected by the identity service. The one-time slot was released; check the service-account credentials and retry.");
  }

  await writeAuditEntry(env, {
    actorUid: "system:setup",
    actorEmail: email,
    action: "owner.provision",
    target: account.localId,
    detail: "initial owner provisioning via setup secret"
  });

  return json({ provisioned: true, uid: account.localId, email });
};
