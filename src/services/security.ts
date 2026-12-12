import { get, ref, remove, update, serverTimestamp } from "firebase/database";
import { getFirebaseDatabase } from "../lib/firebase";
import { currentUserToken, currentSessionId } from "./auth";
import { callApi } from "../lib/api";
import type { SecurityEvent, SessionRecord } from "../types";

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

export async function endSession(uid: string, sessionId: string): Promise<void> {
  await remove(ref(getFirebaseDatabase(), `sessions/${uid}/${sessionId}`));
}

export async function endOtherSessions(uid: string, keepSessionId: string): Promise<number> {
  const sessions = await getSessions(uid);
  const others = sessions.filter((s) => s.id !== keepSessionId);
  await Promise.all(others.map((s) => endSession(uid, s.id)));
  return others.length;
}

export async function touchSession(uid: string): Promise<void> {
  const sessionId = currentSessionId();
  await update(ref(getFirebaseDatabase(), `sessions/${uid}/${sessionId}`), {
    sessionId,
    lastSeen: serverTimestamp()
  }).catch(() => undefined);
}
