import { get, ref } from "firebase/database";
import { getFirebaseDatabase } from "../lib/firebase";
import { currentUserToken, currentSessionId } from "./auth";
import { callApi } from "../lib/api";
import type { SecurityEvent, SessionRecord } from "../types";

export interface RevokeResult {
  revoked: boolean;
  removedRecords?: number;
  semantics: string;
}

export async function reportBackendEvent(type: string, detail?: string): Promise<void> {
  const token = await currentUserToken();
  if (!token) return;
  await callApi("/auth/event", { type, detail, sessionId: currentSessionId() }, { token }).catch(() => undefined);
}

export async function getSecurityEvents(uid: string): Promise<(SecurityEvent & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), `securityEvents/${uid}`));
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val() as Record<string, SecurityEvent>)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, 100);
}

export async function getSessions(uid: string): Promise<(SessionRecord & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), `sessions/${uid}`));
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val() as Record<string, SessionRecord>)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (b.lastSeen ?? b.createdAt ?? 0) - (a.lastSeen ?? a.createdAt ?? 0));
}

export async function endSession(uid: string, sessionId: string): Promise<RevokeResult> {
  void uid;
  const token = await currentUserToken();
  if (!token) {
    return { revoked: false, semantics: "You must be signed in to revoke a session record." };
  }
  const result = await callApi<RevokeResult>("/auth/sessions/revoke", { sessionId }, { token });
  if (!result.ok) {
    return { revoked: false, semantics: result.message };
  }
  return result.data;
}

export async function endOtherSessions(uid: string, keepSessionId: string): Promise<RevokeResult> {
  void uid;
  const token = await currentUserToken();
  if (!token) {
    return { revoked: false, semantics: "You must be signed in to revoke sessions." };
  }
  const result = await callApi<RevokeResult>("/auth/sessions/revoke-others", { keepSessionId }, { token });
  if (!result.ok) {
    return { revoked: false, semantics: result.message };
  }
  return result.data;
}
