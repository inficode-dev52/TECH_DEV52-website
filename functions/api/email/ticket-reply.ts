import { errorJson, json, readJson, str } from "../lib/http";
import { isStaff, requireUser, rdbGet } from "../lib/firebase";
import { emailConfigured, sendEmail } from "../lib/email";
import type { Env } from "../../env";

interface TicketRecord {
  email: string;
  subject: string;
  ticketId: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await requireUser(request, env);
  if (!isStaff(identity)) return errorJson(403, "forbidden", "Staff authorization is required.");

  const body = await readJson<{ ticketId?: unknown }>(request);
  const ticketId = str(body?.ticketId, 64);
  if (!ticketId) return errorJson(400, "invalid-request", "ticketId is required.");

  const ticket = (await rdbGet(env, `tickets/${ticketId}`)) as TicketRecord | null;
  if (!ticket) return errorJson(404, "not-found", "Ticket not found.");

  if (!emailConfigured(env)) {
    return errorJson(501, "email-not-configured", "Email delivery is not configured on the backend. No reply notification was sent — this is not a simulated delivery.");
  }

  const result = await sendEmail(
    env,
    ticket.email,
    `New reply on your support ticket (${ticket.ticketId})`,
    `Hi,\n\nSupport has replied to your TECH_DEV52 ticket "${ticket.subject}" (ID: ${ticket.ticketId}).\n\nYou can read the reply in your dashboard under Support tickets.\n\n— TECH_DEV52`
  );
  if (!result.sent) return errorJson(502, result.code ?? "email-failed", result.message ?? "Email delivery failed.");
  return json({ sent: true });
};
