import { SignJWT, createRemoteJWKSet, importPKCS8, jwtVerify } from "jose";
import type { Env } from "../../env";

const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwks/securetoken@system.gserviceaccount.com")
);

export interface VerifiedToken {
  uid: string;
  email?: string;
  role?: string;
  admin: boolean;
}

export async function verifyIdToken(token: string, env: Env): Promise<VerifiedToken | null> {
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID
    });
    if (!payload.sub) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email : undefined,
      role: typeof payload.role === "string" ? payload.role : undefined,
      admin: payload.admin === true
    };
  } catch {
    return null;
  }
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header || !header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

export async function requireUser(request: Request, env: Env): Promise<VerifiedToken | null> {
  const token = bearerToken(request);
  if (!token) return null;
  return verifyIdToken(token, env);
}

export function isStaff(identity: VerifiedToken | null): boolean {
  if (!identity) return false;
  if (identity.admin) return true;
  return identity.role === "owner" || identity.role === "administrator" || identity.role === "support";
}

export function isOwnerOrAdmin(identity: VerifiedToken | null): boolean {
  if (!identity) return false;
  return identity.admin && (identity.role === "owner" || identity.role === "administrator");
}

interface CachedToken {
  value: string;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedToken>();

async function serviceAccountKey(env: Env): Promise<CryptoKey> {
  const pem = env.SERVICE_ACCOUNT_KEY.replace(/\\n/g, "\n");
  return importPKCS8(pem, "RS256");
}

export async function getAccessToken(env: Env, scope: string): Promise<string> {
  const cached = tokenCache.get(scope);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;

  const now = Math.floor(Date.now() / 1000);
  const key = await serviceAccountKey(env);
  const assertion = await new SignJWT({ scope })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(env.SERVICE_ACCOUNT_EMAIL)
    .setSubject(env.SERVICE_ACCOUNT_EMAIL)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  if (!response.ok) throw new Error(`token exchange failed: ${response.status}`);
  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("token exchange returned no access token");
  tokenCache.set(scope, { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 });
  return data.access_token;
}

function dbUrl(env: Env, path: string): string {
  const base = env.FIREBASE_DATABASE_URL.replace(/\/$/, "");
  return `${base}/${path}.json`;
}

export async function rdbGet(env: Env, path: string): Promise<unknown> {
  const accessToken = await getAccessToken(env, "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email");
  const response = await fetch(`${dbUrl(env, path)}?access_token=${encodeURIComponent(accessToken)}`);
  if (!response.ok) throw new Error(`rdb get failed: ${response.status}`);
  const text = await response.text();
  return text === "null" ? null : JSON.parse(text);
}

export async function rdbSet(env: Env, path: string, value: unknown): Promise<void> {
  const accessToken = await getAccessToken(env, "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email");
  const response = await fetch(`${dbUrl(env, path)}?access_token=${encodeURIComponent(accessToken)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value)
  });
  if (!response.ok) throw new Error(`rdb set failed: ${response.status}`);
}

export async function rdbPatch(env: Env, path: string, value: unknown): Promise<void> {
  const accessToken = await getAccessToken(env, "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email");
  const response = await fetch(`${dbUrl(env, path)}?access_token=${encodeURIComponent(accessToken)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value)
  });
  if (!response.ok) throw new Error(`rdb patch failed: ${response.status}`);
}

export async function rdbDelete(env: Env, path: string): Promise<void> {
  const accessToken = await getAccessToken(env, "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email");
  const response = await fetch(`${dbUrl(env, path)}?access_token=${encodeURIComponent(accessToken)}`, {
    method: "DELETE"
  });
  if (!response.ok) throw new Error(`rdb delete failed: ${response.status}`);
}

export interface AccountUpdate {
  localId: string;
  customAttributes?: Record<string, unknown> | null;
  disableUser?: boolean;
  revokeRefreshTokens?: boolean;
}

export async function updateAccount(env: Env, update: AccountUpdate): Promise<boolean> {
  const accessToken = await getAccessToken(env, "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/firebase.database");
  const body: Record<string, unknown> = { localId: update.localId };
  if (update.customAttributes !== undefined) {
    body.customAttributes = JSON.stringify(update.customAttributes ?? {});
  }
  if (update.disableUser !== undefined) body.disableUser = update.disableUser;
  if (update.revokeRefreshTokens) body.revokeRefreshTokens = true;

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:update`,
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body)
    }
  );
  return response.ok;
}

export async function lookupAccountByEmail(env: Env, email: string): Promise<{ localId: string } | null> {
  const accessToken = await getAccessToken(env, "https://www.googleapis.com/auth/identitytoolkit");
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:lookup`,
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ email: [email] })
    }
  );
  if (!response.ok) return null;
  const data = (await response.json()) as { users?: { localId: string }[] };
  return data.users?.[0]?.localId ? { localId: data.users[0].localId } : null;
}

export function describeDevice(userAgentHeader: string): string {
  const ua = userAgentHeader.toLowerCase();
  const browser = ua.includes("firefox")
    ? "Firefox"
    : ua.includes("edg")
      ? "Edge"
      : ua.includes("chrome")
        ? "Chrome"
        : ua.includes("safari")
          ? "Safari"
          : "Unknown browser";
  const os = ua.includes("android")
    ? "Android"
    : ua.includes("iphone") || ua.includes("ipad")
      ? "iOS"
      : ua.includes("mac os")
        ? "macOS"
        : ua.includes("windows")
          ? "Windows"
          : ua.includes("linux")
            ? "Linux"
            : "Unknown OS";
  return `${browser} · ${os}`;
}
