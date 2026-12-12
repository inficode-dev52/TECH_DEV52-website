import { errorJson, json, readJson, str } from "../lib/http";
import { requireUser, rdbGet } from "../lib/firebase";
import { emailConfigured, sendEmail } from "../lib/email";
import type { Env } from "../../env";

interface TicketRecord {
  uid: string;
  email: string;
  subject: string;
  ticketId: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!identity) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");

  const body = await readJson<{ ticketId?: unknown }>(request);
  const ticketId = str(body?.ticketId, 64);
  if (!ticketId) return errorJson(400, "invalid-request", "ticketId is required.");

  const ticket = (await rdbGet(env, `tickets/${ticketId}`)) as TicketRecord | null;
  if (!ticket || ticket.uid !== identity.uid) {
    return errorJson(403, "forbidden", "This ticket does not belong to your account.");
  }

  if (!emailConfigured(env)) {
    return errorJson(501, "email-not-configured", "Email delivery is not configured on the backend. No confirmation email was sent — this is not a simulated delivery.");
  }

  const result = await sendEmail(
    env,
    ticket.email,
    `We received your support ticket (${ticket.ticketId})`,
    `Hi,\n\nTECH_DEV52 received your support ticket "${ticket.subject}" (ID: ${ticket.ticketId}).\n\nYou can follow the conversation in your dashboard under Support tickets.\n\n— TECH_DEV52`
  );
  if (!result.sent) return errorJson(502, result.code ?? "email-failed", result.message ?? "Email delivery failed.");
  return json({ sent: true });
};
