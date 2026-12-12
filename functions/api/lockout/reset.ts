import { json, readJson, str, clientIp, sha256Hex } from "../lib/http";
import { resetFailures } from "../lib/lockout";
import type { Env } from "../../env";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<{ email?: unknown; allIps?: unknown }>(request);
  const email = str(body?.email, 200);
  if (!email) return json({ ok: false }, 200);

  const ipHash = body?.allIps === true ? undefined : await sha256Hex(clientIp(request));
  await resetFailures(env, email, ipHash);
  return json({ ok: true });
};
