import { errorJson, json, readJson, str, sha256Hex, clientIp } from "../lib/http";
import { registerFailure } from "../lib/lockout";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ email?: unknown }>(request);
  const email = str(body?.email, 200);
  if (!email) return errorJson(400, "invalid-request", "A valid email is required.");

  const ipHash = await sha256Hex(clientIp(request));
  const state = await registerFailure(env, email, ipHash);
  return json(state);
};
