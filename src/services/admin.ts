import { get, push, ref, serverTimestamp, set, update } from "firebase/database";
import { getFirebaseDatabase } from "../lib/firebase";
import { fetchList } from "./database";
import type { AuditLogRecord, PrivacyRequestRecord, UserRole } from "../types";
import { currentUserToken } from "./auth";
import { callApi } from "../lib/api";

export async function writeAuditLog(entry: {
  actorUid: string;
  actorEmail: string;
  action: string;
  target?: string;
  detail?: string;
}): Promise<void> {
  const db = getFirebaseDatabase();
  const node = push(ref(db, "adminAuditLogs"));
  const record: AuditLogRecord = {
    ...entry,
    detail: entry.detail ? entry.detail.slice(0, 500) : undefined,
    at: serverTimestamp() as unknown as number
  };
  await set(node, record);
}

export async function getAuditLogs(): Promise<(AuditLogRecord & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), "adminAuditLogs"));
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val() as Record<string, AuditLogRecord>)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, 200);
}

export async function createPrivacyRequest(
  uid: string,
  email: string,
  type: PrivacyRequestRecord["type"],
  detail: string
): Promise<void> {
  const db = getFirebaseDatabase();
  const node = push(ref(db, "privacyRequests"));
  const record: PrivacyRequestRecord = {
    uid,
    email,
    type,
    status: "received",
    detail: detail.slice(0, 2000),
    createdAt: serverTimestamp() as unknown as number
  };
  await set(node, record);
}

export async function getPrivacyRequests(uid?: string): Promise<(PrivacyRequestRecord & { id: string })[]> {
  const list = uid
    ? await fetchList<PrivacyRequestRecord>("privacyRequests", { orderBy: "uid", equals: uid })
    : await fetchList<PrivacyRequestRecord>("privacyRequests");
  return list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function setPrivacyRequestStatus(id: string, status: PrivacyRequestRecord["status"]): Promise<void> {
  await update(ref(getFirebaseDatabase(), `privacyRequests/${id}`), { status, updatedAt: serverTimestamp() as unknown as number });
}

export async function setUserRole(targetUid: string, role: UserRole | "none"): Promise<{ ok: boolean; message?: string }> {
  const token = await currentUserToken();
  if (!token) return { ok: false, message: "Not signed in." };
  const result = await callApi<{ set: boolean }>("/admin/role", { uid: targetUid, role }, { token });
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true };
}

export async function suspendUser(targetUid: string, suspended: boolean): Promise<{ ok: boolean; message?: string }> {
  const token = await currentUserToken();
  if (!token) return { ok: false, message: "Not signed in." };
  const result = await callApi<{ set: boolean }>("/admin/suspend", { uid: targetUid, suspended }, { token });
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true };
}

export async function getAccountSummaries(): Promise<
  Record<string, { displayName?: string; email?: string; createdAt?: number | null; accountStatus?: string }>
> {
  const snapshot = await get(ref(getFirebaseDatabase(), "users"));
  if (!snapshot.exists()) return {};
  return snapshot.val() as Record<string, { displayName?: string; email?: string; createdAt?: number | null; accountStatus?: string }>;
}

export async function provisionOwner(setupSecret: string, email: string): Promise<{ ok: boolean; message: string }> {
  const result = await callApi<{ provisioned: boolean; uid: string; email: string }>("/admin/setup", {
    setupSecret,
    email
  });
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: `Owner claim granted to ${result.data.email}. They must sign out and sign in again to receive it.` };
}

export async function sendTestEmail(): Promise<{ ok: boolean; message: string }> {
  const token = await currentUserToken();
  if (!token) return { ok: false, message: "Not signed in." };
  const result = await callApi<{ sent: boolean }>("/email/test", {}, { token });
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: "Test email accepted by the provider." };
}
