import { get, push, ref, remove, serverTimestamp, set, update } from "firebase/database";
import { getFirebaseDatabase } from "../lib/firebase";
import { fetchList } from "./database";
import { currentUserToken } from "./auth";
import { callApi } from "../lib/api";
import { sanitizeText, validateTicketDescription, validateTicketSubject, containsSecretLike } from "../lib/validation";
import type { TicketCategory, TicketMessageRecord, TicketPriority, TicketRecord, TicketStatus } from "../types";

export const TICKET_CATEGORIES: { value: TicketCategory; label: string }[] = [
  { value: "technical", label: "Technical problem" },
  { value: "account", label: "Login or account issue" },
  { value: "bug", label: "Website bug" },
  { value: "feature", label: "Feature request" },
  { value: "project-enquiry", label: "Project enquiry" },
  { value: "privacy", label: "Privacy or data request" },
  { value: "general", label: "General question" }
];

export const TICKET_STATUSES: TicketStatus[] = ["open", "in-progress", "waiting-user", "resolved", "closed"];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  "in-progress": "In Progress",
  "waiting-user": "Waiting for User",
  resolved: "Resolved",
  closed: "Closed"
};

export interface CreateTicketInput {
  category: TicketCategory;
  subject: string;
  description: string;
  priority: TicketPriority;
  email: string;
  uid: string;
}

export interface CreateTicketResult {
  ok: boolean;
  ticketId?: string;
  message?: string;
}

export async function createTicket(input: CreateTicketInput): Promise<CreateTicketResult> {
  const subjectError = validateTicketSubject(input.subject);
  if (subjectError) return { ok: false, message: subjectError };
  const descriptionError = validateTicketDescription(input.description);
  if (descriptionError) return { ok: false, message: descriptionError };
  if (containsSecretLike(input.description) || containsSecretLike(input.subject)) {
    return {
      ok: false,
      message: "Never include passwords, OTP codes or session tokens in a ticket. Please remove them and try again."
    };
  }

  const db = getFirebaseDatabase();
  const ticketRef = push(ref(db, "tickets"));
  const ticketId = ticketRef.key as string;
  const ticket: TicketRecord = {
    ticketId,
    uid: input.uid,
    email: sanitizeText(input.email, 200),
    category: input.category,
    subject: sanitizeText(input.subject, 140),
    description: sanitizeText(input.description, 5000),
    priority: input.priority,
    status: "open",
    createdAt: serverTimestamp() as unknown as number,
    updatedAt: serverTimestamp() as unknown as number
  };
  await set(ticketRef, ticket);
  await set(push(ref(db, `ticketMessages/${ticketId}`)), {
    uid: input.uid,
    role: "user",
    body: ticket.description,
    at: serverTimestamp()
  });

  const token = await currentUserToken();
  if (token) {
    await callApi("/email/ticket-confirmation", { ticketId }, { token }).catch(() => undefined);
  }
  return { ok: true, ticketId };
}

export async function getUserTickets(uid: string): Promise<(TicketRecord & { id: string })[]> {
  const list = await fetchList<TicketRecord>("tickets", { orderBy: "uid", equals: uid });
  return list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function getAllTickets(): Promise<(TicketRecord & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), "tickets"));
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val() as Record<string, TicketRecord>)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function getTicket(ticketId: string): Promise<(TicketRecord & { id: string }) | null> {
  const snapshot = await get(ref(getFirebaseDatabase(), `tickets/${ticketId}`));
  if (!snapshot.exists()) return null;
  return { id: ticketId, ...(snapshot.val() as TicketRecord) };
}

export async function getTicketMessages(
  ticketId: string,
  _viewerUid: string,
  _isStaff: boolean
): Promise<(TicketMessageRecord & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), `ticketMessages/${ticketId}`));
  if (!snapshot.exists()) return [];
  const messages = Object.entries(snapshot.val() as Record<string, TicketMessageRecord>).map(([id, value]) => ({
    id,
    ...value
  }));
  return messages.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}

export async function getInternalNotes(ticketId: string): Promise<(TicketMessageRecord & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), `ticketNotes/${ticketId}`));
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val() as Record<string, TicketMessageRecord>)
    .map(([id, value]) => ({ id, ...value }))
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}

export async function replyToTicket(
  ticketId: string,
  uid: string,
  body: string,
  role: "user" | "admin",
  attachmentName?: string
): Promise<{ ok: boolean; message?: string }> {
  if (body.trim().length < 2) return { ok: false, message: "Reply cannot be empty." };
  if (containsSecretLike(body)) {
    return { ok: false, message: "Never include passwords, OTP codes or session tokens in a reply." };
  }
  const db = getFirebaseDatabase();
  await set(push(ref(db, `ticketMessages/${ticketId}`)), {
    uid,
    role,
    body: sanitizeText(body, 5000),
    at: serverTimestamp(),
    ...(attachmentName ? { attachmentName: sanitizeText(attachmentName, 200) } : {})
  });
  await update(ref(db, `tickets/${ticketId}`), {
    updatedAt: serverTimestamp(),
    ...(role === "admin" ? { status: "waiting-user" } : { status: "open" })
  });
  if (role === "admin") {
    const token = await currentUserToken();
    if (token) await callApi("/email/ticket-reply", { ticketId }, { token }).catch(() => undefined);
  }
  return { ok: true };
}

export async function addInternalNote(ticketId: string, uid: string, body: string): Promise<{ ok: boolean; message?: string }> {
  if (body.trim().length < 2) return { ok: false, message: "Note cannot be empty." };
  const db = getFirebaseDatabase();
  await set(push(ref(db, `ticketNotes/${ticketId}`)), {
    uid,
    role: "internal",
    body: sanitizeText(body, 5000),
    at: serverTimestamp()
  });
  return { ok: true };
}

export async function setTicketStatus(ticketId: string, status: TicketStatus): Promise<void> {
  await update(ref(getFirebaseDatabase(), `tickets/${ticketId}`), { status, updatedAt: serverTimestamp() });
}

export async function setTicketPriority(ticketId: string, priority: TicketPriority): Promise<void> {
  await update(ref(getFirebaseDatabase(), `tickets/${ticketId}`), { priority, updatedAt: serverTimestamp() });
}

export async function assignTicket(ticketId: string, adminUid: string | null): Promise<void> {
  await update(ref(getFirebaseDatabase(), `tickets/${ticketId}`), { assignedAdmin: adminUid, updatedAt: serverTimestamp() });
}

export async function deleteTicket(ticketId: string): Promise<void> {
  const db = getFirebaseDatabase();
  await remove(ref(db, `tickets/${ticketId}`));
  await remove(ref(db, `ticketMessages/${ticketId}`));
}
