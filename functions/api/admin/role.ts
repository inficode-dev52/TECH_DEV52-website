import { errorJson, json, readJson, str } from "../lib/http";
import { isOwnerOrAdmin, lookupAccountByUid, requireUser, updateAccount, writeAuditEntry } from "../lib/firebase";
import { canAssignRole, type AssignableRole } from "../lib/roles";
import type { Env } from "../../env";

const ROLES = new Set(["owner", "administrator", "support", "content", "none"]);

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const caller = await requireUser(request, env);
  if (!caller) return errorJson(401, "unauthenticated", "A valid Firebase ID token is required.");
  if (!isOwnerOrAdmin(caller)) {
    return errorJson(403, "forbidden", "Only owner or administrator accounts can change roles.");
  }

  const body = await readJson<{ uid?: unknown; role?: unknown }>(request);
  const uid = str(body?.uid, 64);
  const role = str(body?.role, 20);
  if (!uid || !role || !ROLES.has(role)) return errorJson(400, "invalid-request", "uid and a valid role are required.");

  const target = await lookupAccountByUid(env, uid);
  if (!target) return errorJson(404, "not-found", "Target account not found.");

  const decision = canAssignRole({
    callerRole: caller.role ?? null,
    callerUid: caller.uid,
    targetUid: uid,
    targetCurrentRole: typeof target.claims.role === "string" ? target.claims.role : null,
    newRole: role as AssignableRole
  });
  if (!decision.allowed) {
    return errorJson(decision.code === "self-demotion-guard" ? 400 : 403, decision.code, decision.message);
  }

  const claims = { ...target.claims };
  if (role === "none") {
    delete claims.admin;
    delete claims.role;
  } else {
    claims.admin = true;
    claims.role = role;
  }

  const ok = await updateAccount(env, { localId: uid, customAttributes: claims, revokeRefreshTokens: true });
  if (!ok) return errorJson(502, "claims-failed", "The claim update was rejected by the identity service.");

  await writeAuditEntry(env, {
    actorUid: caller.uid,
    actorEmail: caller.email ?? "",
    action: "user.role",
    target: uid,
    detail: `role set to ${role} by caller role ${caller.role ?? "none"}`
  });

  return json({ set: true, role });
};
