import { errorJson, json, readJson, str } from "../lib/http";
import { pushId, requireUser, rdbGet, rdbSet } from "../lib/firebase";
import { emailConfigured, sendEmail } from "../lib/email";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity || !identity.email) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");

  const body = await readJson<{ guardianEmail?: unknown; guardianName?: unknown }>(request);
  const guardianEmail = str(body?.guardianEmail, 200)?.toLowerCase();
  const guardianName = str(body?.guardianName, 100);
  if (!guardianEmail) return errorJson(400, "invalid-request", "A guardian email address is required.");

  const profile = (await rdbGet(env, `users/${identity.uid}`)) as { accountStatus?: string; displayName?: string } | null;
  if (profile?.accountStatus !== "pending-guardian-consent") {
    return errorJson(409, "not-pending", "Guardian consent is not pending for this account.");
  }

  await rdbSet(env, `securityEvents/${identity.uid}/${pushId()}`, {
    type: "guardian-consent-request",
    at: Date.now(),
    detail: "guardian consent request recorded; no verification is claimed until consent is received through the documented channel"
  });

  if (!emailConfigured(env)) {
    return errorJson(501, "email-not-configured", "Email delivery is not configured. The guardian consent request was recorded, but no email was sent and none is simulated. Configure RESEND_API_KEY and EMAIL_FROM, or confirm guardian consent through the privacy contact channel documented on the site.");
  }

  const result = await sendEmail(
    env,
    guardianEmail,
    "Guardian consent requested for a TECH_DEV52 account",
    `Hello${guardianName ? ` ${guardianName}` : ""},\n\nA TECH_DEV52 account registered with ${identity.email} lists you as the parent or guardian of a person under 16. The account cannot be used until you confirm you consent to it.\n\nTo give or refuse consent, or to ask for the account to be deleted, contact our privacy support channel from the TECH_DEV52 Privacy Centre. We do not collect identity documents through the website.\n\n— TECH_DEV52`
  );
  if (!result.sent) return errorJson(502, result.code ?? "email-failed", result.message ?? "Email delivery failed.");
  return json({ requested: true });
};
