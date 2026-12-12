export type UserRole = "owner" | "administrator" | "support" | "content";

export interface AdminClaims {
  admin?: boolean;
  role?: UserRole;
}

export type TicketCategory =
  | "technical"
  | "account"
  | "bug"
  | "feature"
  | "project-enquiry"
  | "privacy"
  | "general";

export type TicketPriority = "low" | "medium" | "high";

export type TicketStatus = "open" | "in-progress" | "waiting-user" | "resolved" | "closed";

export type ProjectCollection = "project" | "client" | "case-study" | "experiment";

export type PublishStatus = "draft" | "published" | "archived";

export interface UserProfile {
  displayName: string;
  email: string;
  createdAt: number | null;
  accountStatus?: "active" | "suspended" | "deactivated" | "pending-guardian-consent";
}

export interface ConsentRecord {
  category: "terms" | "privacy-policy" | "age-eligibility" | "marketing" | "cookie-preferences" | "guardian-consent";
  status: "granted" | "withdrawn" | "acknowledged" | "pending";
  policyVersion: string;
  at: number | null;
  withdrawnAt?: number | null;
}

export interface ConsentState {
  termsVersion?: string;
  termsAt?: number;
  privacyVersion?: string;
  privacyAt?: number;
  marketing?: boolean;
  marketingAt?: number;
  cookie?: CookiePreferences;
  cookieAt?: number;
}

export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
}

export interface SecurityEvent {
  type: string;
  at: number | null;
  ip?: string | null;
  userAgent?: string | null;
  detail?: string;
}

export interface SessionRecord {
  sessionId: string;
  device: string;
  ip?: string | null;
  createdAt: number | null;
  lastSeen: number | null;
}

export interface ProjectRecord {
  slug: string;
  title: string;
  shortDescription: string;
  description: string;
  collection: ProjectCollection;
  category: string;
  techStack: string[];
  thumbnailUrl?: string;
  galleryUrls?: string[];
  overview?: string;
  features?: string[];
  problem?: string;
  solution?: string;
  liveUrl?: string;
  sourceUrl?: string;
  demoVideoUrl?: string;
  clientName?: string;
  completedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  status: PublishStatus;
  featured?: boolean;
  sortOrder?: number;
  createdAt?: number | null;
  updatedAt?: number | null;
}

export interface ArticleRecord {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  tags?: string[];
  status: PublishStatus;
  publishedAt?: number | null;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: number | null;
  updatedAt?: number | null;
}

export interface ServiceRecord {
  title: string;
  slug: string;
  description: string;
  deliverables?: string[];
  sortOrder?: number;
  status: PublishStatus;
}

export interface FaqRecord {
  question: string;
  answer: string;
  category: string;
  sortOrder?: number;
  status: PublishStatus;
}

export interface AnnouncementRecord {
  title: string;
  body: string;
  kind: "announcement" | "maintenance" | "incident";
  status: PublishStatus;
  scheduledFor?: string;
  createdAt?: number | null;
}

export interface LegalDocumentRecord {
  slug: string;
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  version: string;
  status: PublishStatus;
  publicationDate: string;
  effectiveDate: string;
  requiresLegalReview?: boolean;
  body: string;
  history?: { version: string; date: string; summary: string }[];
  updatedAt?: number | null;
}

export interface TicketRecord {
  ticketId: string;
  uid: string;
  email: string;
  category: TicketCategory;
  subject: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedAdmin?: string | null;
  createdAt: number | null;
  updatedAt: number | null;
}

export type TicketMessageRole = "user" | "admin" | "internal";

export interface TicketMessageRecord {
  uid: string;
  role: TicketMessageRole;
  body: string;
  at: number | null;
  attachmentName?: string;
}

export interface ClientAssignmentRecord {
  projectId: string;
  clientUid: string;
  title: string;
  status: string;
  overview?: string;
  milestones?: { id: string; title: string; status: string; dueDate?: string }[];
  updates?: { id: string; body: string; at: number | null }[];
  deliverables?: { id: string; label: string; url: string }[];
  feedback?: { id: string; body: string; at: number | null }[];
  createdAt?: number | null;
}

export interface PrivacyRequestRecord {
  uid: string;
  email: string;
  type: "data-export" | "correction" | "deletion";
  status: "received" | "in-progress" | "completed" | "rejected";
  detail?: string;
  createdAt: number | null;
  updatedAt?: number | null;
}

export interface AuditLogRecord {
  actorUid: string;
  actorEmail: string;
  action: string;
  target?: string;
  detail?: string;
  at: number | null;
}

export interface SiteSettingsPublic {
  contactEmail?: string;
  location?: string;
  socialLinks?: { id: string; label: string; url: string }[];
  homeIntro?: string;
  aboutIntro?: string;
  founderBio?: string;
  processSteps?: { id: string; title: string; body: string }[];
  ownerUid?: string;
}

export type ResourceKey =
  | "projects"
  | "articles"
  | "services"
  | "faqs"
  | "announcements"
  | "legalDocuments";
