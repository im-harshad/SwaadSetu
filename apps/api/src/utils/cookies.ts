import type { CookieOptions } from "express";
import { env } from "../config/env.js";

/**
 * Resolves cookie SameSite/Secure settings safely across local HTTP and
 * cross-subdomain HTTPS cloud deployments (such as Railway `.up.railway.app`).
 */
export function buildCookieOptions(path: string, maxAgeMs?: number): CookieOptions {
  const isHttpsApi = env.API_URL.startsWith("https://");
  const isProd = env.NODE_ENV === "production";

  let sameSite: "lax" | "strict" | "none" = env.COOKIE_SAME_SITE ?? "lax";
  if (!env.COOKIE_SAME_SITE && isProd && isHttpsApi) {
    try {
      const apiHost = new URL(env.API_URL).hostname;
      const primaryCorsOrigin = env.CORS_ORIGIN.split(",")[0]?.trim() ?? "";
      const webHost = primaryCorsOrigin ? new URL(primaryCorsOrigin).hostname : "";
      if (webHost && apiHost !== webHost) {
        sameSite = "none";
      }
    } catch {
      sameSite = "lax";
    }
  }

  return {
    httpOnly: true,
    sameSite,
    secure: sameSite === "none" ? true : isProd && isHttpsApi,
    path,
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}
