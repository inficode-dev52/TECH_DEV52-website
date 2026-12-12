export interface FieldDef {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "tags" | "number" | "checkbox" | "url";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
}

export interface ResourceConfig {
  key: string;
  title: string;
  node: string;
  slugIndex?: "projects" | "articles";
  titleField: string;
  defaults: Record<string, unknown>;
  fields: FieldDef[];
  hasStatus: boolean;
  description: string;
}

const publishStatusOptions = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" }
];

const collectionOptions = [
  { value: "project", label: "Studio project" },
  { value: "client", label: "Client work" },
  { value: "case-study", label: "Case study" },
  { value: "experiment", label: "Experiment" }
];

const projectFields: FieldDef[] = [
  { key: "title", label: "Title", type: "text", required: true },
  { key: "slug", label: "Slug (auto if left blank)", type: "text" },
  { key: "shortDescription", label: "Short description", type: "textarea", required: true },
  { key: "description", label: "Full description", type: "textarea", required: true },
  { key: "collection", label: "Collection", type: "select", options: collectionOptions, required: true },
  { key: "category", label: "Category", type: "text", required: true },
  { key: "techStack", label: "Tech stack", type: "tags", hint: "Comma-separated list" },
  { key: "thumbnailUrl", label: "Thumbnail URL", type: "url" },
  { key: "galleryUrls", label: "Gallery image URLs", type: "tags", hint: "Comma-separated URLs" },
  { key: "overview", label: "Overview", type: "textarea" },
  { key: "features", label: "Features", type: "tags", hint: "Comma-separated list" },
  { key: "problem", label: "Problem", type: "textarea" },
  { key: "solution", label: "Solution", type: "textarea" },
  { key: "liveUrl", label: "Live URL", type: "url" },
  { key: "sourceUrl", label: "Source code URL", type: "url" },
  { key: "demoVideoUrl", label: "Demo video URL", type: "url" },
  { key: "clientName", label: "Client name (if authorized)", type: "text" },
  { key: "completedAt", label: "Completion date", type: "text", hint: "e.g. 2025-06" },
  { key: "seoTitle", label: "SEO title", type: "text" },
  { key: "seoDescription", label: "SEO description", type: "textarea" },
  { key: "status", label: "Status", type: "select", options: publishStatusOptions, required: true },
  { key: "featured", label: "Featured", type: "checkbox" },
  { key: "sortOrder", label: "Sort order", type: "number" }
];

export const RESOURCE_CONFIGS: Record<string, ResourceConfig> = {
  projects: {
    key: "projects",
    title: "Projects",
    node: "projects",
    slugIndex: "projects",
    titleField: "title",
    hasStatus: true,
    description: "Studio projects. Published records appear at /projects and get their own detail page.",
    defaults: { collection: "project", status: "draft", techStack: [], galleryUrls: [], features: [], featured: false, sortOrder: 0, category: "" },
    fields: projectFields
  },
  clientWork: {
    key: "clientWork",
    title: "Client work",
    node: "projects",
    slugIndex: "projects",
    titleField: "title",
    hasStatus: true,
    description: "Client engagements (stored as projects with the 'client' collection). Only publish what the client authorized.",
    defaults: { collection: "client", status: "draft", techStack: [], galleryUrls: [], features: [], featured: false, sortOrder: 0, category: "" },
    fields: projectFields
  },
  services: {
    key: "services",
    title: "Services",
    node: "services",
    titleField: "title",
    hasStatus: true,
    description: "Published services appear on /services and the homepage.",
    defaults: { status: "draft", deliverables: [], sortOrder: 0 },
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "slug", label: "Slug", type: "text" },
      { key: "description", label: "Description", type: "textarea", required: true },
      { key: "deliverables", label: "Deliverables", type: "tags", hint: "Comma-separated list" },
      { key: "sortOrder", label: "Sort order", type: "number" },
      { key: "status", label: "Status", type: "select", options: publishStatusOptions, required: true }
    ]
  },
  articles: {
    key: "articles",
    title: "Articles",
    node: "articles",
    slugIndex: "articles",
    titleField: "title",
    hasStatus: true,
    description: "Journal articles. Published records appear at /journal with detail pages.",
    defaults: { status: "draft", tags: [] },
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "slug", label: "Slug (auto if left blank)", type: "text" },
      { key: "excerpt", label: "Excerpt", type: "textarea", required: true },
      { key: "body", label: "Body", type: "textarea", required: true, hint: "Separate paragraphs with a blank line" },
      { key: "tags", label: "Tags", type: "tags" },
      { key: "seoTitle", label: "SEO title", type: "text" },
      { key: "seoDescription", label: "SEO description", type: "textarea" },
      { key: "status", label: "Status", type: "select", options: publishStatusOptions, required: true }
    ]
  },
  faqs: {
    key: "faqs",
    title: "FAQ",
    node: "faqs",
    titleField: "question",
    hasStatus: true,
    description: "Published FAQs appear at /faq with search and category filters.",
    defaults: { status: "draft", category: "general", sortOrder: 0 },
    fields: [
      { key: "question", label: "Question", type: "text", required: true },
      { key: "answer", label: "Answer", type: "textarea", required: true },
      { key: "category", label: "Category", type: "text", required: true },
      { key: "sortOrder", label: "Sort order", type: "number" },
      { key: "status", label: "Status", type: "select", options: publishStatusOptions, required: true }
    ]
  },
  announcements: {
    key: "announcements",
    title: "Announcements",
    node: "announcements",
    titleField: "title",
    hasStatus: true,
    description: "Site-wide announcements, maintenance notices and incidents. The newest published one shows in the announcement bar and on /status.",
    defaults: { status: "draft", kind: "announcement" },
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "body", label: "Body", type: "textarea", required: true },
      {
        key: "kind",
        label: "Kind",
        type: "select",
        required: true,
        options: [
          { value: "announcement", label: "Announcement" },
          { value: "maintenance", label: "Maintenance notice" },
          { value: "incident", label: "Incident" }
        ]
      },
      { key: "scheduledFor", label: "Scheduled for (maintenance)", type: "text" },
      { key: "status", label: "Status", type: "select", options: publishStatusOptions, required: true }
    ]
  },
  legal: {
    key: "legal",
    title: "Legal documents",
    node: "legalDocuments",
    titleField: "title",
    hasStatus: true,
    description: "Terms, Privacy Policy, Cookie Policy and other legal documents. Draft text is marked for legal review until the owner releases it.",
    defaults: { status: "draft", version: "1.0.0-draft", requiresLegalReview: true, history: [] },
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "slug", label: "Slug (privacy, terms, cookies, disclaimer, accessibility)", type: "text", required: true },
      { key: "version", label: "Version", type: "text", required: true },
      { key: "publicationDate", label: "Publication date", type: "text", required: true },
      { key: "effectiveDate", label: "Effective date", type: "text", required: true },
      { key: "body", label: "Body", type: "textarea", required: true, hint: "Separate paragraphs with a blank line" },
      { key: "requiresLegalReview", label: "Requires legal review (shows draft notice)", type: "checkbox" },
      { key: "status", label: "Status", type: "select", options: publishStatusOptions, required: true }
    ]
  }
};
