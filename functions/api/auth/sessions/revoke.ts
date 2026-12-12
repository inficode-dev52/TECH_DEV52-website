import { errorJson, json, readJson, str } from "../../lib/http";
import { pushId, requireUser, rdbDelete, rdbSet } from "../../lib/firebase";
import type { Env } from "../../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");

  const body = await readJson<{ sessionId?: unknown }>(request);
  const sessionId = str(body?.sessionId, 64);
  if (!sessionId) return errorJson(400, "invalid-request", "sessionId is required.");

  await rdbDelete(env, `sessions/${identity.uid}/${sessionId}`);
  await rdbSet(env, `securityEvents/${identity.uid}/${pushId()}`, {
    type: "session-revoked",
    at: Date.now(),
    detail: `session record ${sessionId} removed at user request`
  });

  return json({
    revoked: true,
    semantics:
      "The trusted session record was removed. Firebase authentication is token-based: the affected device keeps working only until its short-lived access token expires (within one hour) unless all tokens are revoked via the revoke-all action."
  });
};
