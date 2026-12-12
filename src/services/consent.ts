import { push, ref, set, update, get, serverTimestamp } from "firebase/database";
import { getFirebaseDatabase } from "../lib/firebase";
import { CURRENT_COOKIE_POLICY_VERSION, CURRENT_PRIVACY_VERSION } from "../lib/config";
import type { ConsentRecord, ConsentState, CookiePreferences } from "../types";

const COOKIE_PREFS_KEY = "td52_cookie_prefs";
const COOKIE_CONSENT_VERSION_KEY = "td52_cookie_consent_version";

export async function recordConsent(
  uid: string,
  record: Omit<ConsentRecord, "at"> & { preferences?: CookiePreferences }
): Promise<void> {
  const db = getFirebaseDatabase();
  const node = push(ref(db, `consents/${uid}`));
  const entry: Record<string, unknown> = {
    category: record.category,
    status: record.status,
    policyVersion: record.policyVersion,
    at: serverTimestamp()
  };
  await set(node, entry);

  const stateRef = ref(db, `consentState/${uid}`);
  if (record.category === "terms" && record.status === "acknowledged") {
    await update(stateRef, { termsVersion: record.policyVersion, termsAt: Date.now() });
  } else if (record.category === "privacy-policy" && record.status === "acknowledged") {
    await update(stateRef, { privacyVersion: record.policyVersion, privacyAt: Date.now() });
  } else if (record.category === "marketing") {
    await update(stateRef, { marketing: record.status === "granted", marketingAt: Date.now() });
  } else if (record.category === "cookie-preferences" && record.preferences) {
    await update(stateRef, { cookie: record.preferences, cookieAt: Date.now() });
  }
}

export async function getConsentHistory(uid: string): Promise<(ConsentRecord & { id: string })[]> {
  const snapshot = await get(ref(getFirebaseDatabase(), `consents/${uid}`));
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val() as Record<string, ConsentRecord>).map(([id, value]) => ({ id, ...value }));
}

export async function getConsentState(uid: string): Promise<ConsentState> {
  const snapshot = await get(ref(getFirebaseDatabase(), `consentState/${uid}`));
  if (!snapshot.exists()) return {};
  return snapshot.val() as ConsentState;
}

export async function updateMarketingConsent(uid: string, granted: boolean): Promise<void> {
  await recordConsent(uid, {
    category: "marketing",
    status: granted ? "granted" : "withdrawn",
    policyVersion: CURRENT_PRIVACY_VERSION
  });
}

const DEFAULT_COOKIE_PREFS: CookiePreferences = {
  essential: true,
  analytics: false,
  marketing: false,
  preferences: false
};

export function loadLocalCookiePrefs(): CookiePreferences | null {
  try {
    const raw = localStorage.getItem(COOKIE_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookiePreferences;
    if (typeof parsed !== "object" || parsed === null) return null;
    return { ...DEFAULT_COOKIE_PREFS, ...parsed, essential: true };
  } catch {
    return null;
  }
}

export function saveLocalCookiePrefs(prefs: CookiePreferences): void {
  localStorage.setItem(COOKIE_PREFS_KEY, JSON.stringify(prefs));
  localStorage.setItem(COOKIE_CONSENT_VERSION_KEY, CURRENT_COOKIE_POLICY_VERSION);
}

export function clearLocalCookiePrefs(): void {
  localStorage.removeItem(COOKIE_PREFS_KEY);
  localStorage.removeItem(COOKIE_CONSENT_VERSION_KEY);
}

export function localConsentVersionMatches(): boolean {
  return localStorage.getItem(COOKIE_CONSENT_VERSION_KEY) === CURRENT_COOKIE_POLICY_VERSION;
}

export async function saveCookieConsent(uid: string | null, prefs: CookiePreferences): Promise<void> {
  saveLocalCookiePrefs(prefs);
  if (uid) {
    await recordConsent(uid, {
      category: "cookie-preferences",
      status: "granted",
      policyVersion: CURRENT_COOKIE_POLICY_VERSION,
      preferences: prefs
    });
  }
}
