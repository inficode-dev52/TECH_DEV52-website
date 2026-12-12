import { errorJson, json, readJson, str } from "../lib/http";
import { isStaff, requireUser, writeAuditEntry } from "../lib/firebase";
import { checkRateLimit } from "../lib/rateLimit";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const caller = await requireUser(request, env);
  if (!caller) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");
  if (!isStaff(caller)) return errorJson(403, "forbidden", "Staff authorization is required to write audit entries.");

  const limit = checkRateLimit(`audit:${caller.uid}`, 30, 60 * 1000);
  if (!limit.allowed) {
    return errorJson(429, "rate-limited", `Too many audit writes. Retry in ${limit.retryAfterSeconds} seconds.`);
  }

  const body = await readJson<{ action?: unknown; target?: unknown; detail?: unknown }>(request);
  const action = str(body?.action, 80);
  if (!action) return errorJson(400, "invalid-request", "action is required.");

  const written = await writeAuditEntry(env, {
    actorUid: caller.uid,
    actorEmail: caller.email ?? "",
    action,
    target: str(body?.target, 64) ?? undefined,
    detail: str(body?.detail, 500) ?? undefined
  });
  if (!written) return errorJson(502, "audit-write-failed", "The audit service rejected the entry.");

  return json({ logged: true });
};
