import { errorJson, json, readJson, str } from "../lib/http";
import { isOwnerOrAdmin, requireUser, rdbPatch, updateAccount } from "../lib/firebase";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const caller = await requireUser(request, env);
  if (!isOwnerOrAdmin(caller)) return errorJson(403, "forbidden", "Only owner or administrator accounts can suspend accounts.");

  const body = await readJson<{ uid?: unknown; suspended?: unknown }>(request);
  const uid = str(body?.uid, 64);
  if (!uid || typeof body?.suspended !== "boolean") {
    return errorJson(400, "invalid-request", "uid and suspended (boolean) are required.");
  }
  if (caller && caller.uid === uid) return errorJson(400, "self-guard", "You cannot suspend your own account.");

  const suspended = body.suspended as boolean;
  const claimsOk = await updateAccount(env, {
    localId: uid,
    customAttributes: suspended ? { suspended: true } : {},
    disableUser: suspended,
    revokeRefreshTokens: true
  });
  if (!claimsOk) return errorJson(502, "account-update-failed", "The account update was rejected by the identity service.");

  await rdbPatch(env, `users/${uid}`, { accountStatus: suspended ? "suspended" : "active" });

  return json({ set: true, suspended });
};
