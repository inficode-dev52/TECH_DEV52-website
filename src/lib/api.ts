import { API_BASE } from "./config";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

export async function callApi<T>(
  path: string,
  body: unknown,
  options: { token?: string | null; method?: string } = {}
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "POST",
      headers: {
        "Content-Type": "application/json",
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
      },
      body: JSON.stringify(body ?? {})
    });
  } catch {
    return { ok: false, status: 0, code: "network", message: "Network error. Check your connection and try again." };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const p = (payload ?? {}) as { code?: string; message?: string };
    return {
      ok: false,
      status: response.status,
      code: p.code ?? "error",
      message: p.message ?? "The request could not be completed. Please try again."
    };
  }
  return { ok: true, data: (payload ?? {}) as T };
}
