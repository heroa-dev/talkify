const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

export function getApiUrl() {
  if (configuredApiUrl) return configuredApiUrl;
  if (typeof window === "undefined") return "http://localhost:4000";
  return `${window.location.protocol}//${window.location.hostname}:4000`;
}

export const API_URL = getApiUrl();

type ApiError = { error: string };

export async function downloadFile(path: string, filename: string) {
  const token = typeof window === "undefined" ? null : window.localStorage.getItem("authToken");
  const res = await fetch(`${getApiUrl()}${path}`, {
    credentials: "include",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : null),
    },
  });
  if (!res.ok) throw new Error(`http_${res.status}`);

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, headers, ...rest } = init;
  const token = typeof window === "undefined" ? null : window.localStorage.getItem("authToken");
  const res = await fetch(`${getApiUrl()}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(json ? { "Content-Type": "application/json" } : null),
      ...(token ? { Authorization: `Bearer ${token}` } : null),
      ...(headers || {}),
    },
    body: json ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });

  const data = (await res.json().catch(() => ({}))) as unknown;
  if (!res.ok) {
    const err = data as Partial<ApiError>;
    throw new Error(err?.error || `http_${res.status}`);
  }
  return data as T;
}

