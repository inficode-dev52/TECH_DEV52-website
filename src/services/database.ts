import {
  ref,
  get,
  set,
  update,
  push,
  remove,
  query,
  orderByChild,
  equalTo,
  limitToLast,
  onValue,
  serverTimestamp,
  type Query
} from "firebase/database";
import { getFirebaseDatabase } from "../lib/firebase";
import { slugify, slugVariant } from "../lib/slug";
import { sanitizeText, isValidHttpUrl } from "../lib/validation";
import type {
  AnnouncementRecord,
  ArticleRecord,
  ClientAssignmentRecord,
  FaqRecord,
  LegalDocumentRecord,
  ProjectRecord,
  ServiceRecord,
  SiteSettingsPublic
} from "../types";

export type EntityRecord = ProjectRecord | ArticleRecord | ServiceRecord | FaqRecord | AnnouncementRecord | LegalDocumentRecord;

export async function fetchOnce<T>(path: string): Promise<T | null> {
  const snapshot = await get(ref(getFirebaseDatabase(), path));
  if (!snapshot.exists()) return null;
  return snapshot.val() as T;
}

export async function fetchList<T>(path: string, options: { orderBy?: string; equals?: string; limit?: number } = {}): Promise<(T & { id: string })[]> {
  let q: Query = ref(getFirebaseDatabase(), path);
  if (options.orderBy && options.equals !== undefined) {
    q = query(q, orderByChild(options.orderBy), equalTo(options.equals));
  } else if (options.orderBy) {
    q = query(q, orderByChild(options.orderBy));
  }
  if (options.limit) q = query(q, limitToLast(options.limit));
  const snapshot = await get(q);
  if (!snapshot.exists()) return [];
  const value = snapshot.val() as Record<string, T>;
  return Object.entries(value).map(([id, record]) => ({ id, ...(record as object) }) as T & { id: string });
}

export function subscribe<T>(path: string, cb: (value: T | null) => void): () => void {
  return onValue(ref(getFirebaseDatabase(), path), (snapshot) => {
    cb(snapshot.exists() ? (snapshot.val() as T) : null);
  });
}

export async function createEntity(path: string, record: EntityRecord): Promise<string> {
  const db = getFirebaseDatabase();
  const node = push(ref(db, path));
  const id = node.key as string;
  const withMeta = { ...record, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  await set(node, withMeta);
  if (path === "projects" || path === "articles") {
    const slug = (record as ProjectRecord | ArticleRecord).slug;
    await set(ref(db, `slugIndex/${path}/${slug}`), id);
  }
  return id;
}

export async function updateEntity(path: string, id: string, record: Partial<EntityRecord>): Promise<void> {
  const db = getFirebaseDatabase();
  await update(ref(db, `${path}/${id}`), { ...record, updatedAt: serverTimestamp() });
  const slug = (record as { slug?: string }).slug;
  if ((path === "projects" || path === "articles") && slug) {
    await set(ref(db, `slugIndex/${path}/${slug}`), id);
  }
}

export async function deleteEntity(path: string, id: string, slug?: string): Promise<void> {
  const db = getFirebaseDatabase();
  await remove(ref(db, `${path}/${id}`));
  if (slug) await remove(ref(db, `slugIndex/${path}/${slug}`));
}

export async function findFreeSlug(indexPath: "projects" | "articles", title: string, existingId?: string): Promise<string> {
  const base = slugify(title) || "untitled";
  const index = (await fetchOnce<Record<string, string>>(`slugIndex/${indexPath}`)) ?? {};
  const takenByOther = new Set(
    Object.entries(index)
      .filter(([, id]) => id !== existingId)
      .map(([slug]) => slug)
  );
  let attempt = 0;
  let candidate = slugVariant(base, attempt);
  while (takenByOther.has(candidate) && attempt < 50) {
    attempt += 1;
    candidate = slugVariant(base, attempt);
  }
  return candidate;
}

export function parseList<T>(value: unknown): (T & { id: string })[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value as Record<string, unknown>).map(([id, record]) => ({
    id,
    ...(record as object)
  })) as (T & { id: string })[];
}

export async function getPublishedProjects(collection?: string): Promise<(ProjectRecord & { id: string })[]> {
  const all = await fetchList<ProjectRecord>("projects", { orderBy: "status", equals: "published" });
  const filtered = collection ? all.filter((p) => p.collection === collection) : all;
  return filtered.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export async function getPublishedArticles(): Promise<(ArticleRecord & { id: string })[]> {
  const all = await fetchList<ArticleRecord>("articles", { orderBy: "status", equals: "published" });
  return all.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
}

export async function getPublishedServices(): Promise<(ServiceRecord & { id: string })[]> {
  const all = await fetchList<ServiceRecord>("services", { orderBy: "status", equals: "published" });
  return all.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export async function getPublishedFaqs(): Promise<(FaqRecord & { id: string })[]> {
  const all = await fetchList<FaqRecord>("faqs", { orderBy: "status", equals: "published" });
  return all.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export async function getPublishedAnnouncements(): Promise<(AnnouncementRecord & { id: string })[]> {
  const all = await fetchList<AnnouncementRecord>("announcements", { orderBy: "status", equals: "published" });
  return all.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function getPublishedLegalDocument(slug: string): Promise<(LegalDocumentRecord & { id: string }) | null> {
  const all = await fetchList<LegalDocumentRecord>("legalDocuments", { orderBy: "status", equals: "published" });
  return all.find((d) => d.slug === slug) ?? null;
}

export async function getSiteSettings(): Promise<SiteSettingsPublic> {
  return (await fetchOnce<SiteSettingsPublic>("siteSettings/public")) ?? {};
}

export function cleanStringArray(values: string[]): string[] {
  return values.map((v) => sanitizeText(v, 120)).filter(Boolean);
}

export function validateEntityUrl(url: string | undefined): string | null {
  if (!url) return null;
  if (!isValidHttpUrl(url)) return "URLs must start with http:// or https://";
  return null;
}

export async function getClientAssignments(uid: string): Promise<(ClientAssignmentRecord & { id: string })[]> {
  return fetchList<ClientAssignmentRecord>("clientAssignments", { orderBy: "clientUid", equals: uid });
}

export async function getClientAssignment(id: string): Promise<(ClientAssignmentRecord & { id: string }) | null> {
  const value = await fetchOnce<ClientAssignmentRecord>(`clientAssignments/${id}`);
  return value ? { id, ...value } : null;
}

export async function getPublishedBySlug<T extends { status?: string }>(
  path: "projects" | "articles",
  slug: string
): Promise<(T & { id: string }) | null> {
  const id = await fetchOnce<string>(`slugIndex/${path}/${slug}`);
  if (!id) return null;
  const record = await fetchOnce<T>(`${path}/${id}`);
  if (!record) return null;
  if (record.status && record.status !== "published") return null;
  return { id, ...record };
}

export async function addClientFeedback(assignmentId: string, uid: string, body: string): Promise<void> {
  const db = getFirebaseDatabase();
  const node = push(ref(db, `clientAssignments/${assignmentId}/feedback`));
  await set(node, { id: node.key, uid, body: sanitizeText(body, 2000), at: serverTimestamp() });
}

export async function countNode(path: string): Promise<number> {
  const snapshot = await get(ref(getFirebaseDatabase(), path));
  if (!snapshot.exists()) return 0;
  return Object.keys(snapshot.val() as object).length;
}
