import { errorJson, json, readJson, str, sha256Hex, clientIp } from "../lib/http";
import { registerFailure } from "../lib/lockout";
import { enforceRateLimit } from "../lib/rateLimit";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = clientIp(request);
  const limit = await enforceRateLimit(env, `lockout-failure:${ip}`, 20, 5 * 60 * 1000);
  if (!limit.allowed) {
    return errorJson(429, "rate-limited", `Too many requests. Retry in ${limit.retryAfterSeconds} seconds.`);
  }

  const body = await readJson<{ email?: unknown }>(request);
  const email = str(body?.email, 200);
  if (!email) return errorJson(400, "invalid-request", "A valid email is required.");

  const ipHash = await sha256Hex(ip);
  const state = await registerFailure(env, email, ipHash);
  return json(state);
};
