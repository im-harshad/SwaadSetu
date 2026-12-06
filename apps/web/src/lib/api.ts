export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export const SOCKET_BASE_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { tableSessionToken?: string; _retried?: boolean } = {},
): Promise<T> {
  const { tableSessionToken, headers, _retried, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!(rest.body instanceof FormData) && !reqHeaders.has("Content-Type")) {
    reqHeaders.set("Content-Type", "application/json");
  }

  if (tableSessionToken) {
    reqHeaders.set("x-table-session", tableSessionToken);
  }

  const res = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...rest,
    headers: reqHeaders,
    credentials: "include",
  });

  if (
    res.status === 401 &&
    !_retried &&
    !tableSessionToken &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/register") &&
    !path.startsWith("/auth/refresh")
  ) {
    const refreshRes = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      return apiRequest<T>(path, { ...options, _retried: true });
    }
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    if (!res.ok) {
      throw new ApiClientError(
        res.status,
        "HTTP_ERROR",
        `Request failed with status ${res.status}`,
      );
    }
    return undefined as T;
  }

  const payload = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !payload.success) {
    throw new ApiClientError(
      res.status,
      payload.error?.code ?? "REQUEST_FAILED",
      payload.error?.message ?? "Request failed",
      payload.error?.details,
    );
  }

  return payload.data as T;
}

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/")) {
    return url;
  }
  if (url.startsWith("/uploads/")) {
    return `${API_BASE_URL}${url}`;
  }
  return url;
}
