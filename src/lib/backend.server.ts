/**
 * Server-only client for calling the internal `backend` Flask service
 * via the Vercel Services binding (`process.env.BACKEND_URL`).
 *
 * Resolved at runtime inside server functions only (never during builds or middleware).
 */

export function getBackendBaseUrl(): string | null {
  const boundUrl = typeof process !== "undefined" ? process.env["BACKEND_URL"] : undefined;
  if (boundUrl && boundUrl.trim()) {
    return boundUrl.trim().replace(/\/+$/, "");
  }
  return null;
}

export async function fetchBackendService<T>(
  path: string,
  init: RequestInit = {},
): Promise<T | null> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) return null;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const targetUrl = new URL(normalizedPath, `${baseUrl}/`);
  const apiKey = typeof process !== "undefined" ? process.env["ADEGA_API_KEY"] : undefined;

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (apiKey && !headers.has("X-Adega-Api-Key")) {
    headers.set("X-Adega-Api-Key", apiKey);
  }

  const res = await fetch(targetUrl, { ...init, headers });
  if (!res.ok) {
    throw new Error(`Backend service error (${res.status}): ${res.statusText}`);
  }
  return (await res.json()) as T;
}
