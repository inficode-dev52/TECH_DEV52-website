import { errorJson, json, readJson, str } from "../lib/http";
import { isOwnerOrAdmin, lookupAccountByUid, requireUser, rdbGet, rdbPatch, updateAccount, writeAuditEntry } from "../lib/firebase";
import { applySuspension } from "../lib/claims";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const caller = await requireUser(request, env);
  if (!caller) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");
  if (!isOwnerOrAdmin(caller)) return errorJson(403, "forbidden", "Only owner or administrator accounts can suspend accounts.");

  const body = await readJson<{ uid?: unknown; suspended?: unknown }>(request);
  const uid = str(body?.uid, 64);
  if (!uid || typeof body?.suspended !== "boolean") {
    return errorJson(400, "invalid-request", "uid and suspended (boolean) are required.");
  }
  if (caller.uid === uid) return errorJson(400, "self-guard", "You cannot suspend your own account.");
  if (caller.role === "administrator" && body.suspended === false) {
    return errorJson(403, "forbidden", "Only the owner account can reactivate suspended accounts.");
  }

  const target = await lookupAccountByUid(env, uid);
  if (!target) return errorJson(404, "not-found", "Target account not found.");

  const profile = (await rdbGet(env, `users/${uid}`)) as { accountStatus?: string } | null;
  if (profile?.accountStatus === "pending-guardian-consent") {
    return errorJson(
      409,
      "guardian-consent-required",
      "This account is waiting for guardian consent. It can only be activated through the verified guardian consent flow, not through suspension management."
    );
  }

  const suspended = body.suspended as boolean;
  const nextClaims = applySuspension(target.claims, suspended);
  const claimsOk = await updateAccount(env, {
    localId: uid,
    customAttributes: nextClaims,
    disableUser: suspended,
    revokeRefreshTokens: true
  });
  if (!claimsOk) return errorJson(502, "account-update-failed", "The account update was rejected by the identity service.");

  await rdbPatch(env, `users/${uid}`, { accountStatus: suspended ? "suspended" : "active" });

  await writeAuditEntry(env, {
    actorUid: caller.uid,
    actorEmail: caller.email ?? "",
    action: suspended ? "user.suspend" : "user.reactivate",
    target: uid,
    detail: suspended
      ? "account disabled, refresh tokens revoked, existing role claims preserved"
      : "account re-enabled, existing role claims preserved"
  });

  return json({ set: true, suspended });
};
