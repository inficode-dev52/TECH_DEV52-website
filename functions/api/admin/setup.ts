import { errorJson, json, readJson, str, timingSafeEqual } from "../lib/http";
import { lookupAccountByEmail, updateAccount } from "../lib/firebase";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.SETUP_SECRET) {
    return errorJson(501, "setup-not-configured", "SETUP_SECRET is not configured in Cloudflare. Owner provisioning is disabled until it is set.");
  }

  const body = await readJson<{ setupSecret?: unknown; email?: unknown }>(request);
  const setupSecret = str(body?.setupSecret, 200);
  const email = str(body?.email, 200)?.toLowerCase();
  if (!setupSecret || !email) return errorJson(400, "invalid-request", "setupSecret and email are required.");

  if (!(await timingSafeEqual(setupSecret, env.SETUP_SECRET))) {
    return errorJson(403, "invalid-secret", "The setup secret is incorrect.");
  }

  const account = await lookupAccountByEmail(env, email);
  if (!account) {
    return errorJson(404, "account-not-found", "No Firebase account exists for this email. Sign up first, then provision.");
  }

  const ok = await updateAccount(env, {
    localId: account.localId,
    customAttributes: { admin: true, role: "owner" }
  });
  if (!ok) return errorJson(502, "claims-failed", "The claim update was rejected by the identity service. Check the service-account credentials.");

  return json({ provisioned: true, uid: account.localId, email });
};
