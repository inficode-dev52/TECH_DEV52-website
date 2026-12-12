import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  getIdTokenResult,
  onAuthStateChanged,
  type User
} from "firebase/auth";
import { ref, get, set, update } from "firebase/database";
import { getFirebaseAuth, getFirebaseDatabase } from "../lib/firebase";
import { callApi } from "../lib/api";
import { CURRENT_TERMS_VERSION, CURRENT_PRIVACY_VERSION } from "../lib/config";
import type { AdminClaims, UserRole } from "../types";
import { recordConsent } from "./consent";
import { describeDevice } from "../lib/format";

export type AgeBand = "18-plus" | "under-18";

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
  acknowledgedPrivacy: boolean;
  ageBand: AgeBand;
  guardianName?: string;
  guardianEmail?: string;
  marketingConsent: boolean;
}

export interface RegisterResult {
  user: User;
  pendingGuardianConsent: boolean;
  guardianEmailStatus: "sent" | "unconfigured" | "failed" | "not-requested";
}

export function mapAuthError(code: string): string {
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in or reset your password.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "This password is too weak. Use at least 10 characters with letters and numbers.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait before trying again. Access to this account may be temporarily locked.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact support for assistance.";
    case "auth/requires-recent-login":
      return "Please sign in again before performing this action.";
    default:
      return "Authentication failed. Please try again, or contact support if the problem continues.";
  }
}

export async function currentUserToken(): Promise<string | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function getRoleClaims(): Promise<AdminClaims> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return {};
  const result = await getIdTokenResult(user);
  return {
    admin: Boolean(result.claims.admin),
    role: (result.claims.role as UserRole | undefined) ?? undefined
  };
}

export async function register(input: RegisterInput): Promise<RegisterResult> {
  const auth = getFirebaseAuth();
  const isMinor = input.ageBand === "under-18";
  if (isMinor && (!input.guardianName || !input.guardianEmail)) {
    throw { code: "guardian-required" };
  }
  const credential = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
  const user = credential.user;
  await updateProfile(user, { displayName: input.fullName.trim() });
  const db = getFirebaseDatabase();
  await set(ref(db, `users/${user.uid}`), {
    displayName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    createdAt: Date.now(),
    accountStatus: isMinor ? "pending-guardian-consent" : "active"
  });
  await recordConsent(user.uid, { category: "terms", status: "acknowledged", policyVersion: CURRENT_TERMS_VERSION });
  await recordConsent(user.uid, {
    category: "privacy-policy",
    status: "acknowledged",
    policyVersion: CURRENT_PRIVACY_VERSION
  });
  await recordConsent(user.uid, { category: "age-eligibility", status: "acknowledged", policyVersion: CURRENT_TERMS_VERSION });
  const marketingConsent = isMinor ? false : input.marketingConsent;
  await recordConsent(user.uid, {
    category: "marketing",
    status: marketingConsent ? "granted" : "withdrawn",
    policyVersion: CURRENT_PRIVACY_VERSION
  });
  if (isMinor) {
    await recordConsent(user.uid, {
      category: "guardian-consent",
      status: "pending",
      policyVersion: CURRENT_PRIVACY_VERSION,
      preferences: undefined
    });
  }
  await sendEmailVerification(user).catch(() => undefined);
  const token = await user.getIdToken();
  await callApi("/auth/event", { type: "signup" }, { token }).catch(() => undefined);

  if (!isMinor) {
    return { user, pendingGuardianConsent: false, guardianEmailStatus: "not-requested" };
  }

  await signOut(auth);
  const guardianResult = await callApi<{ requested: boolean }>(
    "/email/guardian-consent",
    { guardianEmail: input.guardianEmail, guardianName: input.guardianName },
    { token }
  );
  const guardianEmailStatus = guardianResult.ok
    ? "sent"
    : guardianResult.code === "email-not-configured"
      ? "unconfigured"
      : "failed";
  return { user, pendingGuardianConsent: true, guardianEmailStatus };
}

export interface LockoutStatus {
  locked: boolean;
  until: number | null;
  attemptsRemaining: number | null;
  source: "unavailable" | "backend";
}

export async function checkLockout(email: string): Promise<LockoutStatus> {
  const result = await callApi<{ locked: boolean; until: number | null; attemptsRemaining: number | null }>(
    "/lockout/status",
    { email }
  );
  if (!result.ok) {
    return { locked: false, until: null, attemptsRemaining: null, source: "unavailable" };
  }
  return { ...result.data, source: "backend" };
}

export async function reportLoginFailure(email: string): Promise<LockoutStatus> {
  const result = await callApi<{ locked: boolean; until: number | null; attemptsRemaining: number | null }>(
    "/lockout/failure",
    { email }
  );
  if (!result.ok) return { locked: false, until: null, attemptsRemaining: null, source: "unavailable" };
  return { ...result.data, source: "backend" };
}

export interface LoginOutcome {
  ok: boolean;
  user?: User;
  message?: string;
  locked?: boolean;
  lockedUntil?: number | null;
  emailVerified?: boolean;
}

export async function login(email: string, password: string): Promise<LoginOutcome> {
  const lock = await checkLockout(email);
  if (lock.locked && lock.until) {
    return {
      ok: false,
      locked: true,
      lockedUntil: lock.until,
      message: "This account is temporarily locked after repeated failed sign-in attempts."
    };
  }
  const auth = getFirebaseAuth();
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const token = await credential.user.getIdToken();
    const event = await callApi("/auth/event", { type: "login", sessionId: currentSessionId() }, { token });
    if (!event.ok && event.status === 403 && (event.code === "account-locked" || event.code === "pending-guardian-consent" || event.code === "account-suspended")) {
      await signOut(auth);
      return {
        ok: false,
        message: event.message,
        locked: event.code === "account-locked",
        lockedUntil: null,
        emailVerified: credential.user.emailVerified
      };
    }
    if (!event.ok && (event.status === 429 || event.status === 0 || event.status >= 500)) {
      await signOut(auth);
      return {
        ok: false,
        message: "Sign-in could not be confirmed by the security backend, so you have been signed out. This is a temporary condition — try again in a few moments.",
        emailVerified: credential.user.emailVerified
      };
    }
    return { ok: true, user: credential.user, emailVerified: credential.user.emailVerified };
  } catch (error) {
    const code = (error as { code?: string }).code ?? "unknown";
    if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") {
      const after = await reportLoginFailure(email);
      return {
        ok: false,
        message: mapAuthError(code),
        locked: after.locked,
        lockedUntil: after.until
      };
    }
    return { ok: false, message: mapAuthError(code) };
  }
}

export async function logout(): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken().catch(() => null);
    if (token) {
      await callApi("/auth/event", { type: "logout", sessionId: currentSessionId() }, { token }).catch(() => undefined);
      await callApi("/auth/sessions/revoke", { sessionId: currentSessionId() }, { token }).catch(() => undefined);
    }
  }
  await signOut(auth);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
  const user = getFirebaseAuth().currentUser;
  const token = user ? await user.getIdToken().catch(() => null) : null;
  if (token) {
    await callApi("/auth/event", { type: "password-reset-request", detail: "requested via forgot-password page" }, { token }).catch(() => undefined);
  }
}

export async function confirmGuardianConsent(
  requestId: string,
  token: string,
  decision: "granted" | "refused"
): Promise<{ ok: boolean; code?: string; message: string }> {
  const result = await callApi<{ decision: string; recorded: boolean }>(
    "/email/guardian-consent/confirm",
    { requestId, token, decision }
  );
  if (!result.ok) return { ok: false, code: result.code, message: result.message };
  return { ok: true, message: decision === "granted" ? "Consent recorded. The account is now active." : "Refusal recorded. The account stays disabled." };
}

export async function resendVerificationEmail(): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Not signed in");
  await sendEmailVerification(user);
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error("Not signed in");
  await signInWithEmailAndPassword(auth, user.email, currentPassword);
  await updatePassword(user, newPassword);
  const token = await user.getIdToken();
  await callApi("/auth/event", { type: "password-change" }, { token });
}

export async function updateProfileName(displayName: string): Promise<void> {
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  await updateProfile(user, { displayName });
  const db = getFirebaseDatabase();
  await update(ref(db, `users/${user.uid}`), { displayName });
}

export async function getProfile(uid: string): Promise<{ displayName: string; email: string; createdAt: number | null; accountStatus?: string } | null> {
  const snapshot = await get(ref(getFirebaseDatabase(), `users/${uid}`));
  if (!snapshot.exists()) return null;
  return snapshot.val();
}

export function onAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), cb);
}

const SESSION_ID_STORAGE_KEY = "td52_session_id";

export function currentSessionId(): string {
  let id = sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_ID_STORAGE_KEY, id);
  }
  return id;
}

export function currentDeviceDescription(): string {
  return describeDevice(navigator.userAgent);
}
