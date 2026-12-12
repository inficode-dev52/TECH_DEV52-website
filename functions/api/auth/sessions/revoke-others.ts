import { errorJson, json, readJson, str } from "../../lib/http";
import { pushId, requireUser, rdbDelete, rdbGet, rdbSet, updateAccount } from "../../lib/firebase";
import type { Env } from "../../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");

  const body = await readJson<{ keepSessionId?: unknown }>(request);
  const keepSessionId = str(body?.keepSessionId, 64);

  const record = (await rdbGet(env, `users/${identity.uid}`)) as { accountStatus?: string } | null;
  if (record?.accountStatus === "suspended") {
    return errorJson(403, "account-suspended", "This account is suspended.");
  }

  const ok = await updateAccount(env, {
    localId: identity.uid,
    revokeRefreshTokens: true
  });
  if (!ok) return errorJson(502, "revocation-failed", "Token revocation was rejected by the identity service.");

  const sessions = (await rdbGet(env, `sessions/${identity.uid}`)) as Record<string, unknown> | null;
  let removed = 0;
  if (sessions) {
    for (const sessionId of Object.keys(sessions)) {
      if (sessionId !== keepSessionId) {
        await rdbDelete(env, `sessions/${identity.uid}/${sessionId}`);
        removed += 1;
      }
    }
  }

  await rdbSet(env, `securityEvents/${identity.uid}/${pushId()}`, {
    type: "session-revoked",
    at: Date.now(),
    detail: `revoked all refresh tokens; ${removed} other session record(s) removed`
  });

  return json({
    revoked: true,
    removedRecords: removed,
    semantics:
      "All refresh tokens for this account were revoked server-side. Every signed-in device (including this one) is signed out when its current access token expires, within one hour at most."
  });
};
