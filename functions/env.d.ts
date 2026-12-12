/// <reference types="@cloudflare/workers-types" />

export interface Env {
  FIREBASE_PROJECT_ID: string;
  FIREBASE_DATABASE_URL: string;
  FIREBASE_WEB_API_KEY: string;
  SERVICE_ACCOUNT_EMAIL: string;
  SERVICE_ACCOUNT_KEY: string;
  SETUP_SECRET: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  RATE_LIMIT_KV?: KVNamespace;
}

export type Handler = (request: Request, env: Env) => Promise<Response>;
