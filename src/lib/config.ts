export const SITE_NAME = "TECH_DEV52";
export const SITE_TAGLINE = "LEARN. BUILD. DEPLOY.";
export const FOUNDER_NAME = "Kunal Jadhav";

export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) ?? "https://techdev52.com";
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) ?? "support@techdev52.com";
export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";
export const SUPPORT_ATTACHMENTS_ENABLED =
  (import.meta.env.VITE_SUPPORT_ATTACHMENTS_ENABLED as string | undefined) === "true";

export const CURRENT_TERMS_VERSION = "1.0.0-draft";
export const CURRENT_PRIVACY_VERSION = "1.0.0-draft";
export const CURRENT_COOKIE_POLICY_VERSION = "1.0.0-draft";
