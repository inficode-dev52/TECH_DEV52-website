import { errorJson, json } from "../lib/http";
import { requireUser } from "../lib/firebase";
import { emailConfigured, sendEmail } from "../lib/email";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity || !identity.email || !identity.admin) {
    return errorJson(403, "forbidden", "Administrator authorization is required.");
  }

  if (!emailConfigured(env)) {
    return errorJson(501, "email-not-configured", "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM in Cloudflare, then try again. No message was sent.");
  }

  const result = await sendEmail(
    env,
    identity.email,
    "TECH_DEV52 test email",
    "This is a test message from the TECH_DEV52 email service. If you received it, transactional delivery is configured correctly."
  );
  if (!result.sent) return errorJson(502, result.code ?? "email-failed", result.message ?? "Email delivery failed.");
  return json({ sent: true });
};
