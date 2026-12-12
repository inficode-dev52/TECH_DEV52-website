import { errorJson, json, readJson, str } from "../lib/http";
import { requireUser, updateAccount } from "../lib/firebase";
import type { Env } from "../../env";

const ROLES = new Set(["owner", "administrator", "support", "content", "none"]);

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const caller = await requireUser(request, env);
  if (!caller || !(caller.admin && (caller.role === "owner" || caller.role === "administrator"))) {
    return errorJson(403, "forbidden", "Only owner or administrator accounts can change roles.");
  }

  const body = await readJson<{ uid?: unknown; role?: unknown }>(request);
  const uid = str(body?.uid, 64);
  const role = str(body?.role, 20);
  if (!uid || !role || !ROLES.has(role)) return errorJson(400, "invalid-request", "uid and a valid role are required.");

  if (caller.uid === uid && role !== "owner") {
    return errorJson(400, "self-demotion-guard", "Use a second owner account before changing your own role.");
  }

  const customAttributes = role === "none" ? {} : { admin: true, role };
  const ok = await updateAccount(env, { localId: uid, customAttributes, revokeRefreshTokens: true });
  if (!ok) return errorJson(502, "claims-failed", "The claim update was rejected by the identity service.");

  return json({ set: true, role });
};
